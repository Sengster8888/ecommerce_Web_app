import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private formatProduct(product: any) {
    if (!product) return null;
    const reviews = product.reviews || [];
    const reviewCount = reviews.length;
    const ratingSum = reviews.reduce((sum: number, r: any) => sum + (r.rating || 0), 0);
    const rating = reviewCount > 0 ? parseFloat((ratingSum / reviewCount).toFixed(1)) : 0;

    let discountPercentage = 0;
    let discountEndDate = null;
    const now = new Date();
    
    if (product.discountProducts && product.discountProducts.length > 0) {
      const activeDiscount = product.discountProducts.find(
        (dp: any) => dp.discount?.isActive && dp.discount?.startDate <= now && dp.discount?.endDate >= now
      )?.discount;
      
      if (activeDiscount) {
         if (activeDiscount.type === 'PERCENTAGE') {
           discountPercentage = Number(activeDiscount.value);
         } else if (activeDiscount.type === 'FIXED_AMOUNT') {
           discountPercentage = Math.round((Number(activeDiscount.value) / Number(product.price)) * 100);
         }
         discountEndDate = activeDiscount.endDate.toISOString();
      }
    }

    return {
      ...product,
      discountPercentage,
      discountEndDate,
      id: product.id?.toString(),
      categoryId: product.categoryId?.toString(),
      price: Number(product.price),
      rating,
      reviewCount,
      variants: product.variants?.map((v: any) => ({
        id: v.id?.toString(),
        productId: v.productId?.toString(),
        color: v.color,
        size: v.size,
        stock: Number(v.stock),
      })),
      images: product.images?.map((img: any) => ({
        ...img,
        id: img.id?.toString(),
        productId: img.productId?.toString(),
      })),
      category: product.category ? {
        ...product.category,
        id: product.category.id?.toString(),
        parentCategoryId: product.category.parentCategoryId?.toString(),
      } : undefined,
    };
  }

  async create(dto: CreateProductDto) {
    const slugExists = await this.prisma.product.findUnique({ where: { slug: dto.slug } });
    if (slugExists) {
      throw new ConflictException('Product slug already exists.');
    }

    const catId = BigInt(dto.categoryId);
    const category = await this.prisma.category.findUnique({ where: { id: catId } });
    if (!category) {
      throw new NotFoundException('Category not found.');
    }

    const created = await this.prisma.product.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        price: dto.price,
        stock: dto.stock,
        status: dto.status ?? 'active',
        colors: dto.colors ?? [],
        sizes: dto.sizes ?? [],
        categoryId: catId,
        images: dto.images ? {
          createMany: {
            data: dto.images.map((img) => ({
              imageUrl: img.imageUrl,
              isPrimary: img.isPrimary ?? false,
              sortOrder: img.sortOrder ?? 0,
            })),
          },
        } : undefined,
      },
      include: { images: true, category: true, reviews: { select: { rating: true } }, discountProducts: { include: { discount: true } } },
    });

    return this.formatProduct(created);
  }

  async findAll(filters: { page: number; limit: number; categoryId?: string; search?: string }) {
    const { page, limit, categoryId, search } = filters;
    const skip = (page - 1) * limit;

    const where: any = {
      status: { not: 'inactive' },
    };
    if (categoryId) {
      where.categoryId = BigInt(categoryId);
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, rawData] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          category: true,
          reviews: { select: { rating: true } },
          discountProducts: { include: { discount: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const data = rawData.map((p) => this.formatProduct(p));

    return {
      data,
      meta: { total, page, lastPage: Math.ceil(total / limit) },
    };
  }

  async findPopular(limit: number) {
    const rawData = await this.prisma.product.findMany({
      where: { status: 'active' },
      take: limit,
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        category: true,
        reviews: { select: { rating: true } },
        discountProducts: { include: { discount: true } },
      },
      orderBy: {
        reviews: {
          _count: 'desc',
        },
      },
    });
    return rawData.map((p) => this.formatProduct(p));
  }

  async findDiscounted(limit: number) {
    const now = new Date();
    const rawData = await this.prisma.product.findMany({
      where: {
        status: 'active',
        discountProducts: {
          some: {
            discount: {
              isActive: true,
              startDate: { lte: now },
              endDate: { gte: now },
            },
          },
        },
      },
      take: limit,
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        category: true,
        reviews: { select: { rating: true } },
        discountProducts: { include: { discount: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rawData.map((p) => this.formatProduct(p));
  }

  async findOne(id: bigint) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        images: true,
        variants: true,
        category: true,
        reviews: { select: { rating: true } },
        discountProducts: { include: { discount: true } },
      },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.formatProduct(product);
  }

  async findBySlug(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        variants: true,
        category: true,
        reviews: { select: { rating: true } },
        discountProducts: { include: { discount: true } },
      },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.formatProduct(product);
  }

  async update(id: bigint, dto: Partial<CreateProductDto>) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException('Product to update not found.');
    }

    let catId: bigint | undefined;
    if (dto.categoryId) {
      catId = BigInt(dto.categoryId);
      const catExists = await this.prisma.category.findUnique({ where: { id: catId } });
      if (!catExists) {
        throw new NotFoundException('Assigned category does not exist.');
      }
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        price: dto.price,
        stock: dto.stock,
        status: dto.status,
        ...(dto.colors !== undefined ? { colors: dto.colors } : {}),
        ...(dto.sizes !== undefined ? { sizes: dto.sizes } : {}),
        categoryId: catId,
      },
      include: { images: true, category: true, reviews: { select: { rating: true } }, discountProducts: { include: { discount: true } } },
    });

    return this.formatProduct(updated);
  }

  async delete(id: bigint) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException('Product to delete not found.');
    }

    const ordersCount = await this.prisma.orderItem.count({ where: { productId: id } });
    if (ordersCount > 0) {
      await this.prisma.product.update({
        where: { id },
        data: { status: 'inactive' },
      });
      return;
    }

    await this.prisma.product.delete({ where: { id } });
  }
}
