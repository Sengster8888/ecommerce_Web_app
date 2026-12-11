import { Test, TestingModule } from '@nestjs/testing';
import { CartsService } from './carts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BadRequestException } from '@nestjs/common';

import { vi } from 'vitest';

describe('CartsService - Stock Check Verification', () => {
  let service: CartsService;

  const mockPrismaService = {
    product: {
      findUnique: vi.fn(),
    },
    productVariant: {
      findFirst: vi.fn(),
    },
    cart: {
      findUnique: vi.fn(),
    },
    cartItem: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    service = module.get<CartsService>(CartsService);
    service = module.get<CartsService>(CartsService);
  });

  it('❌ Should throw BadRequestException if requested quantity exceeds product stock', async () => {
    // Mock standard product with low stock
    mockPrismaService.product.findUnique.mockResolvedValue({
      id: BigInt(1),
      name: 'Test Product',
      stock: 5, // Only 5 items in stock
      status: 'active',
    });

    // Mock existing cart with no items
    mockPrismaService.cart.findUnique.mockResolvedValue({
      id: BigInt(1),
      userId: 'user-uuid',
      items: [],
    });

    await expect(
      service.addItemToCart('user-uuid', { productId: '1', quantity: 10 }), // Requesting 10 items
    ).rejects.toThrow(BadRequestException);
  });

  it('updates quantity, color, and size for an owned cart item', async () => {
    mockPrismaService.cartItem.findUnique.mockResolvedValue({
      id: BigInt(5),
      cartId: BigInt(1),
      productId: BigInt(2),
      quantity: 1,
      selectedColor: 'Blue',
      selectedSize: 'M',
      cart: { userId: 'user-uuid' },
      product: { stock: 10 },
    });
    mockPrismaService.cartItem.findFirst.mockResolvedValue(null);
    mockPrismaService.productVariant.findFirst.mockResolvedValue({ stock: 5 });
    mockPrismaService.cartItem.update.mockResolvedValue({ id: BigInt(5) });

    await service.updateCartItem('user-uuid', BigInt(5), {
      quantity: 3,
      color: 'Red',
      size: 'L',
    });

    expect(mockPrismaService.cartItem.update).toHaveBeenCalledWith({
      where: { id: BigInt(5) },
      data: { quantity: 3, selectedColor: 'Red', selectedSize: 'L' },
      include: { product: true },
    });
  });

  it('rejects a quantity above the selected variant stock', async () => {
    mockPrismaService.cartItem.findUnique.mockResolvedValue({
      id: BigInt(5),
      cartId: BigInt(1),
      productId: BigInt(2),
      quantity: 1,
      selectedColor: null,
      selectedSize: null,
      cart: { userId: 'user-uuid' },
      product: { stock: 10 },
    });
    mockPrismaService.productVariant.findFirst.mockResolvedValue({ stock: 2 });

    await expect(
      service.updateCartItem('user-uuid', BigInt(5), {
        quantity: 3,
        color: 'Red',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
