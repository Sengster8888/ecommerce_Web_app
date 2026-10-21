import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AddToCartDto } from './dto/add-to-cart.dto.js';

@Injectable()
export class CartsService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper: Retrieve active cart or create one lazily
  async getOrCreateCart(userId: string) {
    let cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: {
                  where: { isPrimary: true }, // Include only primary thumbnail for lighter payload
                  take: 1,
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!cart) {
      cart = await this.prisma.cart.create({
        data: { userId },
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: { where: { isPrimary: true }, take: 1 },
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      });
    }

    return cart;
  }

  // Add item to cart with dynamic stock level check
  async addItemToCart(userId: string, dto: AddToCartDto) {
    const prodId = BigInt(dto.productId);

    // 1. Fetch current product and verify existence + status
    const product = await this.prisma.product.findUnique({
      where: { id: prodId },
    });

    if (!product || product.status !== 'active') {
      throw new NotFoundException('The requested product is not available.');
    }

    // 2. Fetch or create the user's cart
    const cart = await this.getOrCreateCart(userId);

    // 3. Check if product with the exact same color and size already exists in the cart
    const selectedColor = dto.color || null;
    const selectedSize = dto.size || null;

    const existingCartItem = cart.items.find(
      (item) =>
        item.productId === prodId &&
        (item.selectedColor || null) === selectedColor &&
        (item.selectedSize || null) === selectedSize,
    );
    const targetQuantity = existingCartItem 
      ? existingCartItem.quantity + dto.quantity 
      : dto.quantity;

    // 4. Enforce inventory boundaries (Check variant-specific stock if available, else product stock)
    if (selectedColor || selectedSize) {
      const variant = await this.prisma.productVariant.findFirst({
        where: {
          productId: prodId,
          ...(selectedColor ? { color: selectedColor } : { color: null }),
          ...(selectedSize ? { size: selectedSize } : { size: null }),
        },
      });

      if (variant && variant.stock < targetQuantity) {
        const variantLabel = [selectedColor, selectedSize].filter(Boolean).join(' / ');
        throw new BadRequestException(
          `Insufficient stock for ${variantLabel}. Only ${variant.stock} available.`,
        );
      }
    }

    if (product.stock < targetQuantity) {
      throw new BadRequestException(
        `Insufficient stock available. Only ${product.stock} item(s) remain in stock, but you requested ${targetQuantity} total in your cart.`,
      );
    }

    // 5. Update if exists, or create new cart item
    if (existingCartItem) {
      return this.prisma.cartItem.update({
        where: { id: existingCartItem.id },
        data: { quantity: targetQuantity },
        include: { product: true },
      });
    }

    return this.prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: prodId,
        quantity: dto.quantity,
        selectedColor,
        selectedSize,
      },
      include: {
        product: true,
      },
    });
  }

  // Update item quantity with dynamic stock level check
  async updateCartItem(userId: string, itemId: bigint, quantity: number) {
    // 1. Find the cart item first
    const cartItem = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: {
        cart: true,
        product: true,
      },
    });

    if (!cartItem) {
      throw new NotFoundException('Cart item not found.');
    }

    // 2. Guard: Ensure the cart item belongs to the authenticated user
    if (cartItem.cart.userId !== userId) {
      throw new ForbiddenException('Access Denied: You do not own this shopping cart.');
    }

    // 3. Enforce inventory boundaries for the updated quantity
    if (cartItem.product.stock < quantity) {
      throw new BadRequestException(
        `Insufficient stock. Only ${cartItem.product.stock} item(s) are available, but you requested ${quantity}.`,
      );
    }

    // 4. Update the quantity
    return this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
      include: { product: true },
    });
  }

  // Remove a single item from the cart
  async removeItemFromCart(userId: string, itemId: bigint): Promise<void> {
    const cartItem = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });

    if (!cartItem) {
      throw new NotFoundException('Cart item not found.');
    }

    if (cartItem.cart.userId !== userId) {
      throw new ForbiddenException('Access Denied: You do not own this shopping cart.');
    }

    await this.prisma.cartItem.delete({
      where: { id: itemId },
    });
  }

  // Clear all items from user's cart
  async clearCart(userId: string): Promise<void> {
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      throw new NotFoundException('Shopping cart not found.');
    }

    await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });
  }
}
