import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardOverview() {
    const [totalSalesResult, totalOrders, totalCustomers, totalProducts] = await Promise.all([
      this.prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: { status: { notIn: ['CANCELLED', 'RETURNED'] } }
      }),
      this.prisma.order.count(),
      this.prisma.user.count({ where: { role: 'customer' } }),
      this.prisma.product.count()
    ]);

    return {
      totalSales: Number(totalSalesResult._sum.totalAmount || 0),
      totalOrders,
      totalCustomers,
      totalProducts
    };
  }

  async getSalesChart(days = 7) {
    const windowDays = days === 30 ? 30 : 7;
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - (windowDays - 1));

    const orders = await this.prisma.order.findMany({
      where: {
        createdAt: { gte: startDate },
        status: { notIn: ['CANCELLED', 'REJECTED'] },
      },
      select: { createdAt: true, totalAmount: true },
    });

    const salesByDay: Record<string, { amount: number; ordersCount: number }> = {};

    for (let i = 0; i < windowDays; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const key = d.toISOString().split('T')[0];
      salesByDay[key] = { amount: 0, ordersCount: 0 };
    }

    for (const order of orders) {
      const key = order.createdAt.toISOString().split('T')[0];
      if (!salesByDay[key]) {
        salesByDay[key] = { amount: 0, ordersCount: 0 };
      }
      salesByDay[key].amount += Number(order.totalAmount);
      salesByDay[key].ordersCount += 1;
    }

    return Object.keys(salesByDay)
      .sort()
      .map((date) => ({
        date,
        amount: Number(salesByDay[date].amount.toFixed(2)),
        ordersCount: salesByDay[date].ordersCount,
      }));
  }

  async getRecentOrders() {
    const orders = await this.prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true, email: true } }
      }
    });

    return orders.map(order => ({
      ...order,
      id: order.id.toString(), // Fix BigInt serialization
      userId: order.userId.toString(),
      totalAmount: Number(order.totalAmount),
    }));
  }

  async getTopProducts() {
    const grouped = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        order: {
          status: { notIn: ['CANCELLED', 'REJECTED'] },
        },
      },
      _sum: {
        quantity: true,
        lineTotal: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: 5,
    });

    if (grouped.length === 0) {
      const fallback = await this.prisma.product.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, price: true, stock: true },
      });
      return fallback.map((product) => ({
        id: product.id.toString(),
        name: product.name,
        price: Number(product.price),
        stock: product.stock,
        unitsSold: 0,
        totalRevenue: 0,
      }));
    }

    const productIds = grouped.map((g) => g.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, price: true, stock: true },
    });
    const productMap = new Map(products.map((p) => [p.id.toString(), p]));

    return grouped.map((g) => {
      const p = productMap.get(g.productId.toString());
      return {
        id: g.productId.toString(),
        name: p?.name || `Product #${g.productId.toString()}`,
        price: p ? Number(p.price) : 0,
        stock: p?.stock ?? 0,
        unitsSold: g._sum.quantity || 0,
        totalRevenue: Number(g._sum.lineTotal || 0),
      };
    });
  }

  async getLowStockProducts() {
    const products = await this.prisma.product.findMany({
      where: { stock: { lte: 5 } },
      take: 5,
      orderBy: { stock: 'asc' },
      select: { id: true, name: true, stock: true }
    });

    return products.map(product => ({
      ...product,
      id: product.id.toString(), // Fix BigInt serialization
    }));
  }
}
