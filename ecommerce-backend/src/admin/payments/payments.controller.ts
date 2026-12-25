import { Controller, Get, Patch, Param, Body, Req, UseGuards, NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaymentsService } from '../../payments/services/payments.service.js';

@ApiTags('Admin - Payments')
@ApiBearerAuth()
@Controller('admin/payments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class PaymentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get all payment transactions' })
  async getAll() {
    const payments = await this.prisma.payment.findMany({
      include: {
        order: {
          select: {
            id: true,
            status: true,
            totalAmount: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((p) => ({
      ...p,
      id: p.id.toString(),
      orderId: p.orderId.toString(),
      amount: Number(p.amount),
      order: p.order
        ? {
            ...p.order,
            id: p.order.id.toString(),
            totalAmount: Number(p.order.totalAmount),
          }
        : null,
    }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment details' })
  async getOne(@Param('id') id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: BigInt(id) },
      include: {
        order: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
            items: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return {
      ...payment,
      id: payment.id.toString(),
      orderId: payment.orderId.toString(),
      amount: Number(payment.amount),
      order: payment.order
        ? {
            ...payment.order,
            id: payment.order.id.toString(),
            totalAmount: Number(payment.order.totalAmount),
            items: payment.order.items.map((item) => ({
              ...item,
              id: item.id.toString(),
              orderId: item.orderId.toString(),
              productId: item.productId.toString(),
              unitPrice: Number(item.unitPrice),
              lineTotal: Number(item.lineTotal),
            })),
          }
        : null,
    };
  }

  @Patch(':id/capture')
  @ApiOperation({ summary: 'Capture COD payment and mark as PAID' })
  async captureCod(@Param('id') id: string, @Req() req: Request) {
    const adminId = (req.user as any)?.id;
    const updated = await this.paymentsService.captureCodPayment(BigInt(id), adminId);
    return {
      message: 'COD payment captured and marked as PAID.',
      payment: {
        ...updated,
        id: updated.id.toString(),
        orderId: updated.orderId.toString(),
        amount: Number(updated.amount),
      },
    };
  }

  @Patch(':id/refund')
  @ApiOperation({ summary: 'Mark a PAID payment as REFUNDED' })
  async refund(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body?: { reason?: string },
  ) {
    const adminId = (req.user as any)?.id;
    const updated = await this.paymentsService.refundPayment(
      BigInt(id),
      adminId,
      body?.reason,
    );
    return {
      message: 'Payment marked as REFUNDED.',
      payment: {
        ...updated,
        id: updated.id.toString(),
        orderId: updated.orderId.toString(),
        amount: Number(updated.amount),
      },
    };
  }
}

