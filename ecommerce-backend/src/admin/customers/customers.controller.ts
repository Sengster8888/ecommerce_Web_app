import { Controller, Get, Patch, Param, Body, UseGuards, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@ApiTags('Admin - Customers')
@ApiBearerAuth()
@Controller('admin/customers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class CustomersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all customers' })
  async getAll() {
    const customers = await this.prisma.user.findMany({
      where: { role: 'customer' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        role: true,
        isEmailVerified: true,
        isSuspended: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            orders: true,
            reviews: true,
            addresses: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return customers;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get customer details' })
  async getOne(@Param('id') id: string) {
    const customer = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        role: true,
        isEmailVerified: true,
        isSuspended: true,
        createdAt: true,
        updatedAt: true,
        addresses: {
          orderBy: { isDefault: 'desc' },
        },
        orders: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            status: true,
            paymentMethod: true,
            totalAmount: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            orders: true,
            reviews: true,
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return {
      ...customer,
      orders: customer.orders.map((o) => ({
        ...o,
        id: o.id.toString(),
        totalAmount: Number(o.totalAmount),
      })),
    };
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update customer status (suspend, verify email, or role)' })
  async updateStatus(
    @Param('id') id: string,
    @Body() body: { isEmailVerified?: boolean; isSuspended?: boolean; role?: string },
  ) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(body.isEmailVerified !== undefined && { isEmailVerified: body.isEmailVerified }),
        ...(body.isSuspended !== undefined && {
          isSuspended: body.isSuspended,
          ...(body.isSuspended ? { refreshTokenHash: null } : {}),
        }),
        ...(body.role !== undefined && { role: body.role }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        isEmailVerified: true,
        isSuspended: true,
        role: true,
      },
    });

    return {
      message: `Customer ${id} status updated successfully`,
      customer: updated,
    };
  }
}

