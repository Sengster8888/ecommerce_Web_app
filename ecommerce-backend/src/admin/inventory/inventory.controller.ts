import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';

interface UpdateInventoryStockBody {
  stock?: number;
  variants?: Array<{
    id?: string;
    color?: string | null;
    size?: string | null;
    stock: number;
  }>;
}

@ApiTags('Admin - Inventory')
@ApiBearerAuth()
@Controller('admin/inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class InventoryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Get full inventory status across products and variants' })
  async getAll(
    @Query('search') search?: string,
    @Query('threshold') thresholdParam?: string,
  ) {
    const threshold = Math.max(1, Number(thresholdParam) || 5);

    const products = await this.prisma.product.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        category: { select: { id: true, name: true } },
        images: { where: { isPrimary: true }, take: 1 },
        variants: { orderBy: [{ color: 'asc' }, { size: 'asc' }] },
      },
      orderBy: [{ stock: 'asc' }, { name: 'asc' }],
    });

    const items = products.map((product) => {
      const variants = product.variants.map((v) => ({
        id: v.id.toString(),
        color: v.color,
        size: v.size,
        stock: v.stock,
        isLowStock: v.stock > 0 && v.stock <= threshold,
        isOutOfStock: v.stock <= 0,
      }));

      const hasOutOfStockVariant = variants.some((v) => v.isOutOfStock);
      const hasLowStockVariant = variants.some((v) => v.isLowStock);

      let stockHealth: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK' = 'IN_STOCK';
      if (product.stock <= 0) {
        stockHealth = 'OUT_OF_STOCK';
      } else if (product.stock <= threshold || hasOutOfStockVariant || hasLowStockVariant) {
        stockHealth = 'LOW_STOCK';
      }

      return {
        id: product.id.toString(),
        name: product.name,
        slug: product.slug,
        price: Number(product.price),
        stock: product.stock,
        status: product.status,
        stockHealth,
        category: product.category
          ? { id: product.category.id.toString(), name: product.category.name }
          : null,
        imageUrl: product.images[0]?.imageUrl || null,
        variants,
        updatedAt: product.updatedAt,
      };
    });

    const summary = {
      totalProducts: items.length,
      inStockCount: items.filter((i) => i.stockHealth === 'IN_STOCK').length,
      lowStockCount: items.filter((i) => i.stockHealth === 'LOW_STOCK').length,
      outOfStockCount: items.filter((i) => i.stockHealth === 'OUT_OF_STOCK').length,
      totalUnits: items.reduce((sum, i) => sum + i.stock, 0),
      threshold,
    };

    return { summary, items };
  }

  @Get('low-stock')
  @ApiOperation({ summary: 'Get low stock alerts for products and variants' })
  async getLowStock(@Query('threshold') thresholdParam?: string) {
    const threshold = Math.max(1, Number(thresholdParam) || 5);

    const products = await this.prisma.product.findMany({
      where: {
        OR: [
          { stock: { lte: threshold } },
          { variants: { some: { stock: { lte: threshold } } } },
        ],
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: {
          where: { stock: { lte: threshold } },
          orderBy: { stock: 'asc' },
        },
      },
      orderBy: { stock: 'asc' },
    });

    return products.map((p) => ({
      id: p.id.toString(),
      name: p.name,
      stock: p.stock,
      status: p.status,
      categoryName: p.category?.name || null,
      lowStockVariants: p.variants.map((v) => ({
        id: v.id.toString(),
        color: v.color,
        size: v.size,
        stock: v.stock,
      })),
    }));
  }

  @Patch(':productId/stock')
  @ApiOperation({ summary: 'Adjust product and/or variant stock levels' })
  async updateStock(
    @Param('productId') productId: string,
    @Body() body: UpdateInventoryStockBody,
  ) {
    const prodId = BigInt(productId);
    const existing = await this.prisma.product.findUnique({
      where: { id: prodId },
      include: { variants: true },
    });

    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    if (body.stock !== undefined && (!Number.isInteger(body.stock) || body.stock < 0)) {
      throw new BadRequestException('Product stock must be a non-negative integer.');
    }

    if (body.variants) {
      for (const v of body.variants) {
        if (!Number.isInteger(v.stock) || v.stock < 0) {
          throw new BadRequestException('Variant stock must be a non-negative integer.');
        }
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (body.variants && body.variants.length > 0) {
        for (const variantUpdate of body.variants) {
          if (variantUpdate.id) {
            await tx.productVariant.updateMany({
              where: { id: BigInt(variantUpdate.id), productId: prodId },
              data: { stock: variantUpdate.stock },
            });
          } else {
            await tx.productVariant.updateMany({
              where: {
                productId: prodId,
                color: variantUpdate.color ?? null,
                size: variantUpdate.size ?? null,
              },
              data: { stock: variantUpdate.stock },
            });
          }
        }
      }

      let nextProductStock = body.stock;
      if (nextProductStock === undefined && body.variants && body.variants.length > 0) {
        const allVariants = await tx.productVariant.findMany({
          where: { productId: prodId },
        });
        nextProductStock = allVariants.reduce((sum, v) => sum + v.stock, 0);
      }

      const finalStock = nextProductStock !== undefined ? nextProductStock : existing.stock;

      // Preserve 'inactive' status; otherwise auto-sync between 'active' and 'out_of_stock'
      const nextStatus =
        existing.status === 'inactive'
          ? 'inactive'
          : finalStock <= 0
            ? 'out_of_stock'
            : 'active';

      return tx.product.update({
        where: { id: prodId },
        data: {
          stock: finalStock,
          status: nextStatus,
        },
        include: {
          variants: { orderBy: [{ color: 'asc' }, { size: 'asc' }] },
        },
      });
    });

    return {
      message: 'Inventory stock updated successfully',
      product: {
        id: updated.id.toString(),
        name: updated.name,
        stock: updated.stock,
        status: updated.status,
        variants: updated.variants.map((v) => ({
          id: v.id.toString(),
          color: v.color,
          size: v.size,
          stock: v.stock,
        })),
      },
    };
  }
}
