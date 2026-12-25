import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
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
  constructor(
    private prisma: PrismaService,
    private cloudinary: CloudinaryService,
  ) {}

  private formatProduct(p: any) {
    return {
      ...p,
      id: p.id.toString(),
      categoryId: p.categoryId.toString(),
      price: Number(p.price),
      imageUrl:
        p.images?.find((img: any) => img.isPrimary)?.imageUrl ||
        p.images?.[0]?.imageUrl ||
        '',
      images: p.images?.map((img: any) => ({
        ...img,
        id: img.id.toString(),
        productId: img.productId.toString(),
      })),
      variants: p.variants?.map((v: any) => ({
        id: v.id.toString(),
        productId: v.productId.toString(),
        color: v.color,
        size: v.size,
        stock: v.stock,
      })),
    };
  }

  private parseStringList(input: any): string[] {
    if (Array.isArray(input)) {
      return input.map((v) => String(v).trim()).filter(Boolean);
    }
    if (typeof input === 'string') {
      const trimmed = input.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          return Array.isArray(parsed)
            ? parsed.map((v) => String(v).trim()).filter(Boolean)
            : [];
        } catch {
          return [];
        }
      }
      return trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }

  private parseVariants(
    input: any,
  ): Array<{ color: string | null; size: string | null; stock: number }> {
    let raw: any = input;

    // Handle duplicate FormData keys (Express/Multer converts repeated keys into an array)
    if (Array.isArray(raw) && raw.every((entry) => typeof entry === 'string')) {
      const jsonEntry = [...raw].reverse().find((s) => s.trim().startsWith('['));
      raw = jsonEntry ?? '[]';
    }

    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      try {
        raw = JSON.parse(trimmed);
      } catch {
        throw new BadRequestException('Invalid variants payload format.');
      }
    }

    if (!Array.isArray(raw)) {
      return [];
    }

    // Deduplicate by (color, size) to respect @@unique([productId, color, size])
    const uniqueMap = new Map<
      string,
      { color: string | null; size: string | null; stock: number }
    >();
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const color = item.color ? String(item.color).trim() : null;
      const size = item.size ? String(item.size).trim() : null;
      const stock = Math.max(0, Number(item.stock) || 0);
      uniqueMap.set(`${color ?? '__NULL__'}:::${size ?? '__NULL__'}`, {
        color,
        size,
        stock,
      });
    }

    return Array.from(uniqueMap.values());
  }

  private parseBigIntId(id: string, label = 'ID'): bigint {
    try {
      return BigInt(id);
    } catch {
      throw new BadRequestException(`Invalid ${label}: ${id}`);
    }
  }

  @Get()
  @ApiOperation({ summary: 'List all products (Admin)' })
  async getAll() {
    const products = await this.prisma.product.findMany({
      include: { category: { select: { name: true } }, images: true, variants: true },
      orderBy: { createdAt: 'desc' },
    });
    return products.map((p) => this.formatProduct(p));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single product details' })
  async getOne(@Param('id') id: string) {
    const prodId = this.parseBigIntId(id, 'product ID');
    const p = await this.prisma.product.findUnique({
      where: { id: prodId },
      include: { images: true, variants: true },
    });
    if (!p) {
      throw new NotFoundException('Product not found.');
    }
    return this.formatProduct(p);
  }

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Create new product' })
  async create(@Body() body: any, @UploadedFile() file?: any) {
    let { categoryId, price, stock, imageUrl, colors, sizes, variants, ...rest } = body;

    if (!categoryId) {
      throw new BadRequestException('Category is required.');
    }
    const catId = this.parseBigIntId(String(categoryId), 'categoryId');

    if (file) {
      const upload = await this.cloudinary.uploadImage(file);
      imageUrl = upload.secure_url;
    }

    const parsedColors = this.parseStringList(colors);
    const parsedSizes = this.parseStringList(sizes);
    const parsedVariants = variants !== undefined ? this.parseVariants(variants) : [];

    // If variants were provided, compute total product stock from variant stocks
    const totalStock =
      parsedVariants.length > 0
        ? parsedVariants.reduce((sum, v) => sum + v.stock, 0)
        : stock !== undefined && stock !== ''
          ? Math.max(0, Number(stock) || 0)
          : 0;

    try {
      const p = await this.prisma.product.create({
        data: {
          name: rest.name,
          slug: rest.slug,
          description: rest.description ?? '',
          status: rest.status || 'active',
          price: price !== undefined && price !== '' ? Number(price) : 0,
          stock: totalStock,
          colors: parsedColors,
          sizes: parsedSizes,
          category: { connect: { id: catId } },
          ...(imageUrl ? { images: { create: [{ imageUrl, isPrimary: true }] } } : {}),
          ...(parsedVariants.length > 0
            ? {
                variants: {
                  create: parsedVariants.map((v) => ({
                    color: v.color,
                    size: v.size,
                    stock: v.stock,
                  })),
                },
              }
            : {}),
        },
        include: { images: true, variants: true, category: { select: { name: true } } },
      });
      return this.formatProduct(p);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException('A product with this slug already exists.');
      }
      if (err?.code === 'P2025') {
        throw new NotFoundException('Selected category was not found.');
      }
      throw err;
    }
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Update existing product' })
  async update(@Param('id') id: string, @Body() body: any, @UploadedFile() file?: any) {
    const prodId = this.parseBigIntId(id, 'product ID');
    const existing = await this.prisma.product.findUnique({ where: { id: prodId } });
    if (!existing) {
      throw new NotFoundException('Product not found.');
    }

    let { categoryId, price, stock, imageUrl, colors, sizes, variants, ...rest } = body;

    if (file) {
      const upload = await this.cloudinary.uploadImage(file);
      imageUrl = upload.secure_url;
    }

    const data: any = {};
    if (rest.name !== undefined) data.name = rest.name;
    if (rest.slug !== undefined) data.slug = rest.slug;
    if (rest.description !== undefined) data.description = rest.description;
    if (rest.status !== undefined) data.status = rest.status;
    if (price !== undefined && price !== '') data.price = Number(price);
    if (categoryId) {
      data.category = { connect: { id: this.parseBigIntId(String(categoryId), 'categoryId') } };
    }

    if (colors !== undefined) {
      data.colors = this.parseStringList(colors);
    }

    if (sizes !== undefined) {
      data.sizes = this.parseStringList(sizes);
    }

    const parsedVariants = variants !== undefined ? this.parseVariants(variants) : undefined;

    if (parsedVariants !== undefined) {
      if (parsedVariants.length > 0) {
        data.stock = parsedVariants.reduce((sum, v) => sum + v.stock, 0);
      } else if (stock !== undefined && stock !== '') {
        data.stock = Math.max(0, Number(stock) || 0);
      }
    } else if (stock !== undefined && stock !== '') {
      data.stock = Math.max(0, Number(stock) || 0);
    }

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        if (imageUrl !== undefined) {
          await tx.productImage.deleteMany({ where: { productId: prodId } });
          if (imageUrl) {
            data.images = { create: [{ imageUrl, isPrimary: true }] };
          }
        }

        if (parsedVariants !== undefined) {
          await tx.productVariant.deleteMany({ where: { productId: prodId } });
          if (parsedVariants.length > 0) {
            data.variants = {
              create: parsedVariants.map((v) => ({
                color: v.color,
                size: v.size,
                stock: v.stock,
              })),
            };
          }
        }

        return tx.product.update({
          where: { id: prodId },
          data,
          include: { images: true, variants: true, category: { select: { name: true } } },
        });
      });

      return this.formatProduct(updated);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException('A product with this slug already exists.');
      }
      if (err?.code === 'P2025') {
        throw new NotFoundException('Product or category not found.');
      }
      throw err;
    }
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete product' })
  async remove(@Param('id') id: string) {
    const prodId = this.parseBigIntId(id, 'product ID');
    const existing = await this.prisma.product.findUnique({ where: { id: prodId } });
    if (!existing) {
      throw new NotFoundException('Product not found.');
    }

    const orderItemCount = await this.prisma.orderItem.count({
      where: { productId: prodId },
    });

    if (orderItemCount > 0) {
      throw new ConflictException(
        `Cannot permanently delete "${existing.name}" because it is linked to ${orderItemCount} existing order item(s). Set its status to "inactive" to hide it from the storefront instead.`,
      );
    }

    try {
      await this.prisma.product.delete({ where: { id: prodId } });
      return { success: true };
    } catch (err: any) {
      if (err?.code === 'P2003') {
        throw new ConflictException(
          'Cannot delete this product because it is referenced by existing records. Mark it as inactive instead.',
        );
      }
      throw err;
    }
  }
}
