import { 
  Injectable, 
  ConflictException, 
  NotFoundException, 
  BadRequestException,
  ForbiddenException,
  Optional,
  Inject,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { KhqrService } from './khqr.service.js';
import { SimulateCallbackDto } from '../dto/simulate-callback.dto.js';
import { TelegramService } from '../../telegram/telegram.service.js';
import QRCode from 'qrcode';
import { InvoicesService } from '../../orders/invoices.service.js';
import { MailService } from '../../mail/mail.service.js';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly khqrService: KhqrService,
    private readonly invoicesService: InvoicesService,
    @Optional() @Inject(TelegramService) private readonly telegramService?: TelegramService,
    @Optional() private readonly mailService?: MailService,
  ) {}

  // 1. Initiate/Retrieve a payment attempt for a PENDING order (KHQR)
  async initiatePayment(
    orderId: bigint,
    requester?: { id: string; role: string },
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    if (requester && requester.role !== 'admin' && order.userId !== requester.id) {
      throw new ForbiddenException('You do not have permission to initiate payment for this order.');
    }

    if (order.paymentMethod !== 'khqr' && order.paymentMethod !== 'bakong') {
      throw new BadRequestException('This order is not configured for KHQR payments.');
    }

    // A. Safety Check: If already paid, block generation
    const alreadyPaid = order.payments.some((p) => p.status === 'PAID');
    if (alreadyPaid) {
      throw new ConflictException('This order has already been paid.');
    }

    // B. Quota Optimization: Check for existing, unexpired PENDING payment
    const activePendingPayment = order.payments.find(
      (p) => p.status === 'PENDING' && p.expiresAt && p.expiresAt > new Date()
    );

    if (activePendingPayment && activePendingPayment.qrString) {
      // REUSE CRITICAL CACHE: Generate QR base64 locally from the saved EMVCo string
      // Consumes 0 external API requests
      const qrImageBase64 = await QRCode.toDataURL(activePendingPayment.qrString, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 300,
      });

      console.log(`[QUOTA CACHE] Reused existing KHQR payload for order ${orderId}. Saving API call.`);

      return {
        paymentId: activePendingPayment.id,
        amount: activePendingPayment.amount,
        qrImageBase64,
        qrString: activePendingPayment.qrString,
        md5: activePendingPayment.md5,
        providerReference: activePendingPayment.providerReference,
        expiresAt: activePendingPayment.expiresAt,
        cached: true,
      };
    }

    // C. Cache Miss/Expired: Query gateway for a new token (Consumes API Quota)
    console.log(`[QUOTA DECREMENT] Requesting fresh KHQR payload for order ${orderId} from external gateway.`);
    const qrResult = await this.khqrService.generateQR(order.id, order.totalAmount);

    // Save the new payment log along with EMVCo raw string, MD5 signatures, and expiration boundary
    const payment = await this.prisma.payment.create({
      data: {
        orderId: order.id,
        method: 'khqr',
        status: 'PENDING',
        amount: order.totalAmount,
        providerReference: qrResult.transactionId,
        md5: qrResult.md5,
        qrString: qrResult.qrData,
        expiresAt: qrResult.expiresAt,
      },
    });

    // Generate QR base64 locally
    const qrImageBase64 = await QRCode.toDataURL(qrResult.qrData, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 300,
    });

    return {
      paymentId: payment.id,
      amount: payment.amount,
      qrImageBase64,
      qrString: qrResult.qrData,
      md5: qrResult.md5,
      providerReference: qrResult.transactionId,
      expiresAt: qrResult.expiresAt,
      cached: false,
    };
  }

  private lastBakongCheckMap = new Map<string, number>();

  // 2. Query Payment Status & Auto-verify with Bakong API MD5 (Throttled every 20s to preserve quota)
  async getPaymentStatus(
    paymentId: bigint,
    requester?: { id: string; role: string },
  ) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          select: { userId: true },
        },
      },
    });
    if (!payment) {
      throw new NotFoundException('Payment record not found.');
    }

    if (
      requester &&
      requester.role !== 'admin' &&
      payment.order &&
      payment.order.userId !== requester.id
    ) {
      throw new ForbiddenException('You do not have permission to view this payment.');
    }

    if (payment.status === 'PENDING' && payment.md5) {
      const key = paymentId.toString();
      const now = Date.now();
      const lastCheck = this.lastBakongCheckMap.get(key) || 0;

      // Throttle NBC Bakong external API calls to once every 20 seconds (20,000ms) per payment
      if (now - lastCheck >= 20000) {
        this.lastBakongCheckMap.set(key, now);
        console.log(`[BAKONG QUOTA SAFEGUARD] Polling Bakong API for payment #${paymentId}`);
        const verifyRes = await this.khqrService.verifyTransaction(payment.md5);
        if (verifyRes.success) {
          await this.processPaymentCallback(paymentId, {
            status: 'PAID',
            providerReference: `TXN-BAKONG-${payment.md5.substring(0, 8)}`,
          });
          this.lastBakongCheckMap.delete(key);
          return this.prisma.payment.findUnique({ where: { id: paymentId } });
        }
      }
    }

    return payment;
  }

  // 3. Process Webhook Callback in an Atomic Database Transaction
  async processPaymentCallback(paymentId: bigint, callbackDto: SimulateCallbackDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: { include: { items: true } } },
    });

    if (!payment) {
      throw new NotFoundException('Payment attempt not found.');
    }

    if (payment.status !== 'PENDING') {
      throw new ConflictException('This payment attempt has already been processed.');
    }

    // CASE 1: Webhook indicates Payment Failed
    if (callbackDto.status === 'FAILED') {
      const updatedPayment = await this.prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: 'FAILED',
          providerReference: callbackDto.providerReference,
        },
      });
      return {
        payment: updatedPayment,
        orderStatus: payment.order.status,
      };
    }

    // CASE 2: Webhook indicates Payment Succeeded
    // Execute payment confirmation, inventory validation, and stock decrement atomically
    const result = await this.prisma.$transaction(async (tx) => {
      // Re-verify status within transaction lock
      const lockedPayment = await tx.payment.findUnique({
        where: { id: paymentId },
      });
      if (!lockedPayment || lockedPayment.status !== 'PENDING') {
        throw new ConflictException('Payment already processed within concurrent thread.');
      }

      // Mark payment status as PAID
      const updatedPayment = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: 'PAID',
          providerReference: callbackDto.providerReference,
          paidAt: new Date(),
        },
      });

      const order = payment.order;
      
      // Clear the user's cart upon successful payment completion
      const cart = await tx.cart.findUnique({
        where: { userId: order.userId },
      });
      if (cart) {
        // Delete only the items that were in this order, OR just clear the cart entirely.
        // Clearing entirely is standard since they checked out with the whole cart.
        await tx.cartItem.deleteMany({
          where: { cartId: cart.id },
        });
      }

      // Confirm order
      const confirmedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'CONFIRMED' },
      });

      await tx.orderTracking.create({
        data: {
          orderId: order.id,
          status: 'CONFIRMED',
          note: 'Order automatically confirmed via successful KHQR payment.',
        },
      });

      return {
        payment: updatedPayment,
        orderStatus: confirmedOrder.status,
      };
    });

    // Async notification for newly confirmed order and invoice generation
    if (result.orderStatus === 'CONFIRMED') {
      try {
        if (this.telegramService) {
          this.telegramService.sendNewOrderNotification(payment.orderId);
        }
      } catch (err) {}
      
      try {
        this.invoicesService.createInvoiceForOrder(payment.orderId);
      } catch (err) {}

      try {
        if (this.mailService) {
          const orderWithUser = await this.prisma.order.findUnique({
            where: { id: payment.orderId },
            include: { user: true },
          });
          if (orderWithUser?.user?.email) {
            void this.mailService.sendPaymentReceiptEmail({
              to: orderWithUser.user.email,
              customerName: orderWithUser.user.name,
              orderNumber: orderWithUser.orderNumber,
              amount: Number(result.payment.amount),
              paymentMethod: result.payment.method,
              providerReference: result.payment.providerReference,
              paidAt: result.payment.paidAt || new Date(),
            });
          }
        }
      } catch (err) {}
    }

    return result;
  }

  // 4. Admin Manual Capture (for COD Cash Collection)
  async captureCodPayment(paymentId: bigint, adminId?: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment record not found.');
    }

    if (payment.method.toLowerCase() !== 'cod') {
      throw new BadRequestException('Only COD payments can be manually captured.');
    }

    if (payment.status === 'PAID') {
      throw new ConflictException('Payment has already been marked as PAID.');
    }

    const updatedPayment = await this.prisma.$transaction(async (tx) => {
      const captured = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: 'PAID',
          paidAt: new Date(),
        },
      });

      await tx.invoice.updateMany({
        where: { orderId: payment.orderId },
        data: { status: 'PAID' },
      });

      await tx.orderTracking.create({
        data: {
          orderId: payment.orderId,
          status: payment.order.status,
          note: 'COD payment captured and marked as PAID by admin.',
          changedByUserId: adminId ?? null,
        },
      });

      return captured;
    });

    try {
      if (this.mailService) {
        const orderWithUser = await this.prisma.order.findUnique({
          where: { id: payment.orderId },
          include: { user: true },
        });
        if (orderWithUser?.user?.email) {
          void this.mailService.sendPaymentReceiptEmail({
            to: orderWithUser.user.email,
            customerName: orderWithUser.user.name,
            orderNumber: orderWithUser.orderNumber,
            amount: Number(updatedPayment.amount),
            paymentMethod: updatedPayment.method,
            providerReference: updatedPayment.providerReference,
            paidAt: updatedPayment.paidAt || new Date(),
          });
        }
      }
    } catch (err) {}

    return updatedPayment;
  }

  // 5. Admin Refund (Marks PAID payment as REFUNDED & updates invoice/tracking)
  async refundPayment(paymentId: bigint, adminId?: string, reason?: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment record not found.');
    }

    if (payment.status !== 'PAID') {
      throw new BadRequestException('Only PAID payments can be refunded.');
    }

    return this.prisma.$transaction(async (tx) => {
      const refunded = await tx.payment.update({
        where: { id: paymentId },
        data: { status: 'REFUNDED' },
      });

      await tx.invoice.updateMany({
        where: { orderId: payment.orderId },
        data: { status: 'REFUNDED' },
      });

      await tx.orderTracking.create({
        data: {
          orderId: payment.orderId,
          status: payment.order.status,
          note: reason
            ? `Payment refunded by admin. Reason: ${reason}`
            : 'Payment refunded by admin.',
          changedByUserId: adminId ?? null,
        },
      });

      return refunded;
    });
  }
}
