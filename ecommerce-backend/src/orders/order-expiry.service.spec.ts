import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrderExpiryService } from './order-expiry.service.js';

describe('OrderExpiryService', () => {
  let service: OrderExpiryService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      order: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      payment: {
        updateMany: vi.fn(),
      },
      product: {
        update: vi.fn(),
      },
      productVariant: {
        updateMany: vi.fn(),
      },
      orderTracking: {
        create: vi.fn(),
      },
      $transaction: vi.fn((cb) => cb(prismaMock)),
    };

    service = new OrderExpiryService(prismaMock);
  });

  it('auto-cancels expired pending KHQR orders and restores product + variant stock', async () => {
    const now = new Date('2026-12-11T10:00:00Z');
    const expiredOrder = {
      id: BigInt(99),
      orderNumber: 'ORD-20261211-9999',
      status: 'PENDING',
      paymentMethod: 'khqr',
      createdAt: new Date('2026-12-11T09:40:00Z'),
      items: [
        {
          productId: BigInt(7),
          quantity: 2,
          colorSnapshot: 'Black',
          sizeSnapshot: 'L',
        },
      ],
      payments: [
        {
          id: BigInt(10),
          status: 'PENDING',
          expiresAt: new Date('2026-12-11T09:55:00Z'),
        },
      ],
    };

    prismaMock.order.findMany.mockResolvedValue([expiredOrder]);
    prismaMock.order.findUnique.mockResolvedValue(expiredOrder);

    const cancelled = await service.expireUnpaidKhqrOrders(now);

    expect(cancelled).toBe(1);
    expect(prismaMock.order.update).toHaveBeenCalledWith({
      where: { id: BigInt(99) },
      data: { status: 'CANCELLED' },
    });
    expect(prismaMock.payment.updateMany).toHaveBeenCalledWith({
      where: { orderId: BigInt(99), status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    expect(prismaMock.product.update).toHaveBeenCalledWith({
      where: { id: BigInt(7) },
      data: { stock: { increment: 2 }, status: 'active' },
    });
    expect(prismaMock.productVariant.updateMany).toHaveBeenCalledWith({
      where: { productId: BigInt(7), color: 'Black', size: 'L' },
      data: { stock: { increment: 2 } },
    });
    expect(prismaMock.orderTracking.create).toHaveBeenCalled();
  });

  it('skips unexpired pending KHQR orders', async () => {
    const now = new Date('2026-12-11T10:00:00Z');
    prismaMock.order.findMany.mockResolvedValue([
      {
        id: BigInt(100),
        orderNumber: 'ORD-20261211-1000',
        status: 'PENDING',
        paymentMethod: 'khqr',
        createdAt: new Date('2026-12-11T09:55:00Z'),
        items: [],
        payments: [
          {
            id: BigInt(11),
            status: 'PENDING',
            expiresAt: new Date('2026-12-11T10:10:00Z'),
          },
        ],
      },
    ]);

    const cancelled = await service.expireUnpaidKhqrOrders(now);

    expect(cancelled).toBe(0);
    expect(prismaMock.order.update).not.toHaveBeenCalled();
  });
});
