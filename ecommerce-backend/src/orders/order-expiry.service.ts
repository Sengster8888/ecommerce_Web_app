import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OrderExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderExpiryService.name);
  private intervalHandle: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    const intervalMs = Number(process.env.KHQR_EXPIRY_CHECK_INTERVAL_MS ?? 5 * 60 * 1000);
    const safeIntervalMs = Number.isFinite(intervalMs) && intervalMs >= 10000 ? intervalMs : 5 * 60 * 1000;

    this.intervalHandle = setInterval(() => {
      void this.expireUnpaidKhqrOrders();
    }, safeIntervalMs);

    // Do not block Node.js process exit if the app is shutting down
    this.intervalHandle.unref?.();
    this.logger.log(`KHQR unpaid order auto-expiry scheduler started (interval: ${Math.round(safeIntervalMs / 1000)}s).`);
  }

  onModuleDestroy() {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  async expireUnpaidKhqrOrders(now = new Date()): Promise<number> {
    if (this.isRunning) {
      return 0;
    }

    this.isRunning = true;
    let cancelledCount = 0;

    try {
      const timeoutMinutes = Number(process.env.KHQR_ORDER_TIMEOUT_MINUTES ?? 30);
      const fallbackCutoff = new Date(
        now.getTime() - (Number.isFinite(timeoutMinutes) ? timeoutMinutes : 30) * 60 * 1000,
      );

      const pendingKhqrOrders = await this.prisma.order.findMany({
        where: {
          status: 'PENDING',
          paymentMethod: { in: ['khqr', 'bakong'] },
        },
        include: {
          items: true,
          payments: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      for (const order of pendingKhqrOrders) {
        // Never cancel if any payment was already settled
        if (order.payments.some((p) => p.status === 'PAID')) {
          continue;
        }

        const latestPaymentWithExpiry = order.payments.find(
          (p) => p.status === 'PENDING' && p.expiresAt !== null,
        );

        const isPaymentExpired = latestPaymentWithExpiry?.expiresAt
          ? latestPaymentWithExpiry.expiresAt <= now
          : false;

        const isOrderTimedOut = order.createdAt <= fallbackCutoff;

        if (!isPaymentExpired && !isOrderTimedOut) {
          continue;
        }

        try {
          await this.prisma.$transaction(async (tx) => {
            // Re-check inside transaction to avoid racing with a concurrent payment settlement
            const freshOrder = await tx.order.findUnique({
              where: { id: order.id },
              include: { payments: true },
            });

            if (
              !freshOrder ||
              freshOrder.status !== 'PENDING' ||
              freshOrder.payments.some((p) => p.status === 'PAID')
            ) {
              return;
            }

            await tx.order.update({
              where: { id: order.id },
              data: { status: 'CANCELLED' },
            });

            await tx.payment.updateMany({
              where: { orderId: order.id, status: 'PENDING' },
              data: { status: 'FAILED' },
            });

            for (const item of order.items) {
              await tx.product.update({
                where: { id: item.productId },
                data: {
                  stock: { increment: item.quantity },
                  status: 'active',
                },
              });

              if (item.colorSnapshot || item.sizeSnapshot) {
                await tx.productVariant.updateMany({
                  where: {
                    productId: item.productId,
                    color: item.colorSnapshot ?? null,
                    size: item.sizeSnapshot ?? null,
                  },
                  data: {
                    stock: { increment: item.quantity },
                  },
                });
              }
            }

            await tx.orderTracking.create({
              data: {
                orderId: order.id,
                status: 'CANCELLED',
                note: 'Order auto-cancelled because the KHQR payment window expired. Reserved stock has been released.',
              },
            });

            cancelledCount++;
          });
        } catch (err: any) {
          this.logger.error(
            `Failed to auto-cancel expired KHQR order #${order.orderNumber}: ${err.message}`,
          );
        }
      }

      if (cancelledCount > 0) {
        this.logger.log(`Auto-cancelled ${cancelledCount} expired unpaid KHQR order(s) and restored stock.`);
      }
    } catch (error: any) {
      this.logger.error(`KHQR auto-expiry sweep failed: ${error.message}`);
    } finally {
      this.isRunning = false;
    }

    return cancelledCount;
  }
}
