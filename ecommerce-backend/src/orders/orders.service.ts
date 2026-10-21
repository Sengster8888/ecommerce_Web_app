import { Injectable, BadRequestException, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CheckoutDto, PaymentMethod } from './dto/checkout.dto.js';
import { TelegramService } from '../telegram/telegram.service.js';
import { DiscountsService } from '../discounts/discounts.service.js';
import { Decimal } from '@prisma/client/runtime/library';
import { InvoicesService } from './invoices.service.js';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramService: TelegramService,
    private readonly discountsService: DiscountsService,
    private readonly invoicesService: InvoicesService,
  ) {}

  async checkout(userId: string, dto: CheckoutDto) {
    const addressId = BigInt(dto.addressId);

    // 1. Validate delivery address ownership
    const address = await this.prisma.address.findFirst({
      where: { id: addressId, userId },
    });
    if (!address) {
      throw new BadRequestException('Invalid delivery address selected.');
    }

    // 2. Retrieve user's active shopping cart and its items
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your shopping cart is empty.');
    }

    // 3. Begin Interactive Prisma Transaction
    const newOrder = await this.prisma.$transaction(async (tx) => {
      let subtotal = 0;

      // Track items and verified stock updates
      const orderItemsData = [];

      for (const item of cart.items) {
        const product = item.product;

        // Fetch fresh product state within transaction with an implicit write-lock
        const dbProduct = await tx.product.findUnique({
          where: { id: product.id },
        });

        if (!dbProduct || dbProduct.status !== 'active') {
          throw new BadRequestException(`Product "${product.name}" is no longer active or available.`);
        }

        // Verify stock limits
        if (dbProduct.stock < item.quantity) {
          throw new ConflictException({
            statusCode: 409,
            errorCode: 'INSUFFICIENT_STOCK',
            message: `Product "${product.name}" has insufficient stock. Only ${dbProduct.stock} items remaining.`,
          });
        }

        // Calculate pricing
        const itemPrice = dbProduct.price;
        const lineTotal = Number(itemPrice) * item.quantity;
        subtotal += lineTotal;

        // Decrement product stock inside transaction
        await tx.product.update({
          where: { id: product.id },
          data: {
            stock: {
              decrement: item.quantity,
            },
            // Auto-update status if inventory is depleted
            status: dbProduct.stock - item.quantity === 0 ? 'out_of_stock' : 'active',
          },
        });

        // Decrement variant stock if color or size is present
        if (item.selectedColor || item.selectedSize) {
          const v = await tx.productVariant.findFirst({
            where: {
              productId: product.id,
              ...(item.selectedColor ? { color: item.selectedColor } : { color: null }),
              ...(item.selectedSize ? { size: item.selectedSize } : { size: null }),
            },
          });
          if (v) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                stock: {
                  decrement: item.quantity,
                },
              },
            });
          }
        }

        // Queue order item snapshot data
        orderItemsData.push({
          productId: product.id,
          productNameSnapshot: product.name,
          colorSnapshot: item.selectedColor || null,
          sizeSnapshot: item.selectedSize || null,
          unitPrice: itemPrice,
          quantity: item.quantity,
          lineTotal: lineTotal,
        });
      }

      // Process optional promo code or automatic discounts
      const cartItemContexts = cart.items.map((item) => ({
        productId: item.productId,
        categoryId: item.product.categoryId,
        unitPrice: Number(item.product.price),
        quantity: item.quantity,
      }));

      const discountResult = await this.discountsService.validateDiscount(
        dto.promoCode,
        subtotal,
        cartItemContexts,
        userId,
      );

      let calculatedDiscount = new Decimal(0);
      let discountId: bigint | null = null;

      if (discountResult.discountId) {
        discountId = BigInt(discountResult.discountId);
        calculatedDiscount = new Decimal(discountResult.discountAmount);

        // Increment the discount utilization count atomically inside active transaction
        await tx.discount.update({
          where: { id: discountId },
          data: {
            usageCount: { increment: 1 },
          },
        });
      }

      // Calculate flat rates/fees (Free Shipping: $0.00)
      const shippingFee = 0.00; 
      const discountNum = Number(calculatedDiscount);
      const totalAmount = Math.max(0, subtotal - discountNum + shippingFee);

      // Generate a human-readable order number (ORD-YYYYMMDD-XXXX)
      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomPart = Math.floor(1000 + Math.random() * 9000).toString();
      const orderNumber = `ORD-${datePart}-${randomPart}`;

      // Set initial state. For COD, default to CONFIRMED. For KHQR, starts PENDING/AWAITING_PAYMENT.
      const initialStatus = dto.paymentMethod === PaymentMethod.COD ? 'CONFIRMED' : 'PENDING';

      // 4. Create Order
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          addressId,
          status: initialStatus,
          subtotal: subtotal,
          discountAmount: calculatedDiscount,
          shippingFee: shippingFee,
          totalAmount: totalAmount,
          paymentMethod: dto.paymentMethod,
          discountId: discountId,
          items: {
            createMany: {
              data: orderItemsData,
            },
          },
        },
      });

      // 5. Initialize Payment Attempt Record
      await tx.payment.create({
        data: {
          orderId: order.id,
          method: dto.paymentMethod,
          status: 'PENDING',
          amount: totalAmount,
        },
      });

      // 6. Write Initial Audit Log in OrderTracking
      await tx.orderTracking.create({
        data: {
          orderId: order.id,
          status: initialStatus,
          note: dto.paymentMethod === PaymentMethod.COD 
            ? 'Order auto-confirmed at creation time (COD Cash on Delivery).'
            : 'Order initialized, awaiting KHQR payment completion.',
        },
      });

      // 7. Clear Shopping Cart Items immediately only if order is CONFIRMED (e.g. COD).
      // For KHQR (PENDING), cart will be cleared via webhook upon successful payment.
      if (initialStatus === 'CONFIRMED') {
        await tx.cartItem.deleteMany({
          where: { cartId: cart.id },
        });
      }

      return order;
    });

    // 8. Outbound async notification (Safely executed outside of DB transactions)
    try {
      if (newOrder.paymentMethod === PaymentMethod.COD) {
        this.telegramService.sendNewOrderNotification(newOrder.id);
        this.invoicesService.createInvoiceForOrder(newOrder.id);
      }
    } catch (error: any) {
      this.logger.error(`Telegram notification failed to trigger: ${error.message}`);
    }

    return newOrder;
  }

  // --- QUERY UTILITIES ---

  async getUserOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { 
        userId
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrderDetails(orderId: bigint, userId: string) {
    return this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: true,
              },
            },
          },
        },
        address: true,
        payments: true,
        orderTracking: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async cancelOrder(orderId: bigint, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, userId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException('Order not found.');
      }

      if (order.status !== 'PENDING') {
        throw new BadRequestException('Only pending orders can be cancelled.');
      }

      // 1. Update order status
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED' },
      });

      // 2. Fail any pending payment records
      await tx.payment.updateMany({
        where: { orderId: order.id, status: 'PENDING' },
        data: { status: 'FAILED' },
      });

      // 3. Restore product stock
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
            status: 'active', // Ensure it's active if it was previously out of stock
          },
        });
      }

      // 4. Cart restoration is no longer needed since PENDING orders (KHQR) do not clear the cart until successful payment.

      return updatedOrder;
    });
  }
}
