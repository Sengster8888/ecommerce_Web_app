import { Injectable, BadRequestException, ConflictException, NotFoundException, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CheckoutDto, PaymentMethod } from './dto/checkout.dto.js';
import { TelegramService } from '../telegram/telegram.service.js';
import { DiscountsService } from '../discounts/discounts.service.js';
import { Decimal } from '@prisma/client/runtime/library';
import { InvoicesService } from './invoices.service.js';
import { calculateShippingFee } from './shipping.util.js';
import { MailService } from '../mail/mail.service.js';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramService: TelegramService,
    private readonly discountsService: DiscountsService,
    private readonly invoicesService: InvoicesService,
    @Optional() private readonly mailService?: MailService,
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

        // Validate & decrement variant stock if color or size is present
        let matchedVariant: { id: bigint; stock: number } | null = null;
        if (item.selectedColor || item.selectedSize) {
          matchedVariant = await tx.productVariant.findFirst({
            where: {
              productId: product.id,
              color: item.selectedColor ?? null,
              size: item.selectedSize ?? null,
            },
          });
          if (matchedVariant && matchedVariant.stock < item.quantity) {
            const variantLabel = [item.selectedColor, item.selectedSize].filter(Boolean).join(' / ');
            throw new ConflictException({
              statusCode: 409,
              errorCode: 'INSUFFICIENT_STOCK',
              message: `Variant "${variantLabel}" for "${product.name}" has insufficient stock. Only ${matchedVariant.stock} items remaining.`,
            });
          }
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

        // Decrement variant stock if matched
        if (matchedVariant) {
          await tx.productVariant.update({
            where: { id: matchedVariant.id },
            data: {
              stock: {
                decrement: item.quantity,
              },
            },
          });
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

      // Calculate province-based shipping fee (Cambodia zones + free shipping threshold)
      const shippingCalc = calculateShippingFee(address.province, subtotal);
      const shippingFee = shippingCalc.shippingFee;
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

        if (this.mailService) {
          const fullOrder = await this.prisma.order.findUnique({
            where: { id: newOrder.id },
            include: { user: true, address: true, items: true },
          });
          if (fullOrder?.user?.email) {
            void this.mailService.sendOrderConfirmationEmail({
              to: fullOrder.user.email,
              customerName: fullOrder.user.name,
              orderNumber: fullOrder.orderNumber,
              paymentMethod: fullOrder.paymentMethod,
              subtotal: Number(fullOrder.subtotal),
              discountAmount: Number(fullOrder.discountAmount),
              shippingFee: Number(fullOrder.shippingFee),
              totalAmount: Number(fullOrder.totalAmount),
              addressSummary: `${fullOrder.address.streetLine}, ${fullOrder.address.commune}, ${fullOrder.address.city}, ${fullOrder.address.province}`,
              items: fullOrder.items.map((item) => ({
                productNameSnapshot: item.productNameSnapshot,
                colorSnapshot: item.colorSnapshot,
                sizeSnapshot: item.sizeSnapshot,
                quantity: item.quantity,
                unitPrice: Number(item.unitPrice),
                lineTotal: Number(item.lineTotal),
              })),
            });
          }
        }
      }
    } catch (error: any) {
      this.logger.error(`Outbound notification failed to trigger: ${error.message}`);
    }

    return newOrder;
  }

  // --- QUERY UTILITIES ---

  async estimateShipping(userId: string, addressId?: string, province?: string, subtotal = 0) {
    let resolvedProvince = province || '';
    if (addressId) {
      const address = await this.prisma.address.findFirst({
        where: { id: BigInt(addressId), userId },
        select: { province: true },
      });
      if (address) {
        resolvedProvince = address.province;
      }
    }
    return calculateShippingFee(resolvedProvince, Number.isFinite(subtotal) ? subtotal : 0);
  }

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

      // 3. Restore product and variant stock
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
            status: 'active', // Ensure it's active if it was previously out of stock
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

      // 4. Write audit log for customer cancellation
      await tx.orderTracking.create({
        data: {
          orderId: order.id,
          status: 'CANCELLED',
          note: 'Order cancelled by customer.',
          changedByUserId: userId,
        },
      });

      return updatedOrder;
    });
  }
}
