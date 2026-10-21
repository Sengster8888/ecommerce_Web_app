import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CloudinaryService } from '../../cloudinary/cloudinary.service.js';

@ApiTags('Admin - Products')
@ApiBearerAuth()
@Controller('admin/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class ProductsController {
  constructor(private prisma: PrismaService, private cloudinary: CloudinaryService) {}

  @Get()
  @ApiOperation({ summary: 'List all products (Admin)' })
  async getAll() {
    const products = await this.prisma.product.findMany({ 
      include: { category: { select: { name: true } }, images: true, variants: true },
      orderBy: { createdAt: 'desc' } 
    });
    return products.map(p => ({ 
      ...p, 
      id: p.id.toString(), 
      categoryId: p.categoryId.toString(), 
      price: Number(p.price),
      imageUrl: p.images?.find((img: any) => img.isPrimary)?.imageUrl || p.images?.[0]?.imageUrl || '',
      variants: p.variants?.map((v: any) => ({
        id: v.id.toString(),
        productId: v.productId.toString(),
        color: v.color,
        size: v.size,
        stock: v.stock,
      })),
    }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single product details' })
  async getOne(@Param('id') id: string) {
    const p = await this.prisma.product.findUnique({ 
      where: { id: BigInt(id) },
      include: { images: true, variants: true }
    });
    if (!p) return null;
    return { 
      ...p, 
      id: p.id.toString(), 
      categoryId: p.categoryId.toString(), 
      price: Number(p.price),
      imageUrl: p.images?.find((img: any) => img.isPrimary)?.imageUrl || p.images?.[0]?.imageUrl || '',
      variants: p.variants?.map((v: any) => ({
        id: v.id.toString(),
        productId: v.productId.toString(),
        color: v.color,
        size: v.size,
        stock: v.stock,
      })),
    };
  }

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Create new product' })
  async create(@Body() body: any, @UploadedFile() file?: any) {
    let { categoryId, price, stock, imageUrl, colors, sizes, variants, ...rest } = body;
    
    if (file) {
      const upload = await this.cloudinary.uploadImage(file);
      imageUrl = upload.secure_url;
    }

    const parsedColors = typeof colors === 'string' 
      ? (colors.startsWith('[') ? JSON.parse(colors) : colors.split(',').map((s: string) => s.trim()).filter(Boolean))
      : (Array.isArray(colors) ? colors : []);

    const parsedSizes = typeof sizes === 'string'
      ? (sizes.startsWith('[') ? JSON.parse(sizes) : sizes.split(',').map((s: string) => s.trim()).filter(Boolean))
      : (Array.isArray(sizes) ? sizes : []);

    let parsedVariants: { color: string; size: string; stock: number }[] = [];
    if (variants) {
      parsedVariants = typeof variants === 'string' ? JSON.parse(variants) : variants;
    }

    // If variants were provided, compute total product stock from variant stocks
    const totalStock = parsedVariants.length > 0
      ? parsedVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
      : (stock ? Number(stock) : 0);

    const p = await this.prisma.product.create({
      data: {
        name: rest.name,
        slug: rest.slug,
        description: rest.description,
        status: rest.status || 'active',
        price: price ? Number(price) : 0,
        stock: totalStock,
        colors: parsedColors,
        sizes: parsedSizes,
        category: { connect: { id: BigInt(categoryId) } },
        ...(imageUrl ? { images: { create: [{ imageUrl, isPrimary: true }] } } : {}),
        ...(parsedVariants.length > 0 ? {
          variants: {
            create: parsedVariants.map(v => ({
              color: v.color || null,
              size: v.size || null,
              stock: Number(v.stock) || 0,
            })),
          },
        } : {}),
      },
      include: { variants: true }
    });
    return { ...p, id: p.id.toString(), categoryId: p.categoryId.toString(), price: Number(p.price) };
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Update existing product' })
  async update(@Param('id') id: string, @Body() body: any, @UploadedFile() file?: any) {
    let { categoryId, price, stock, imageUrl, colors, sizes, variants, ...rest } = body;
    
    if (file) {
      const upload = await this.cloudinary.uploadImage(file);
      imageUrl = upload.secure_url;
    }

    const data: any = { };
    if (rest.name !== undefined) data.name = rest.name;
    if (rest.slug !== undefined) data.slug = rest.slug;
    if (rest.description !== undefined) data.description = rest.description;
    if (rest.status !== undefined) data.status = rest.status;
    if (price !== undefined) data.price = Number(price);
    if (categoryId) data.category = { connect: { id: BigInt(categoryId) } };
    
    if (colors !== undefined) {
      data.colors = typeof colors === 'string'
        ? (colors.startsWith('[') ? JSON.parse(colors) : colors.split(',').map((s: string) => s.trim()).filter(Boolean))
        : (Array.isArray(colors) ? colors : []);
    }

    if (sizes !== undefined) {
      data.sizes = typeof sizes === 'string'
        ? (sizes.startsWith('[') ? JSON.parse(sizes) : sizes.split(',').map((s: string) => s.trim()).filter(Boolean))
        : (Array.isArray(sizes) ? sizes : []);
    }

    if (imageUrl !== undefined) {
      await this.prisma.productImage.deleteMany({ where: { productId: BigInt(id) } });
      if (imageUrl) {
        data.images = { create: [{ imageUrl, isPrimary: true }] };
      }
    }

    // Handle variants synchronization
    if (variants !== undefined) {
      const parsedVariants: { color?: string | null; size?: string | null; stock: number }[] =
        typeof variants === 'string' ? JSON.parse(variants) : variants;

      await this.prisma.productVariant.deleteMany({ where: { productId: BigInt(id) } });
      if (parsedVariants.length > 0) {
        data.variants = {
          create: parsedVariants.map(v => ({
            color: v.color || null,
            size: v.size || null,
            stock: Number(v.stock) || 0,
          })),
        };
        // Update total stock automatically
        data.stock = parsedVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
      } else if (stock !== undefined) {
        data.stock = Number(stock);
      }
    } else if (stock !== undefined) {
      data.stock = Number(stock);
    }

    const p = await this.prisma.product.update({
      where: { id: BigInt(id) },
      data,
      include: { variants: true },
    });
    return { ...p, id: p.id.toString(), categoryId: p.categoryId.toString(), price: Number(p.price) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete product' })
  async remove(@Param('id') id: string) {
    await this.prisma.product.delete({ where: { id: BigInt(id) } });
    return { success: true };
  }
}
