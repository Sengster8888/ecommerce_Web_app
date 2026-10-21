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

  async getSalesChart() {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: sevenDaysAgo }, status: { notIn: ['CANCELLED'] } },
      select: { createdAt: true, totalAmount: true }
    });
    
    const salesByDay = orders.reduce((acc, order) => {
      const date = order.createdAt.toISOString().split('T')[0];
      acc[date] = (acc[date] || 0) + Number(order.totalAmount);
      return acc;
    }, {} as Record<string, number>);

    return Object.keys(salesByDay).map(date => ({ date, amount: salesByDay[date] }));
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
    const products = await this.prisma.product.findMany({
      take: 5,
      orderBy: { price: 'desc' }, 
      select: { id: true, name: true, price: true, stock: true }
    });

    return products.map(product => ({
      ...product,
      id: product.id.toString(), // Fix BigInt serialization
      price: Number(product.price),
    }));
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
