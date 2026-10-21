import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';

import { DashboardService } from './dashboard.service.js';

@ApiTags('Admin - Dashboard')
@ApiBearerAuth()
@Controller('admin/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get Dashboard Overview' })
  getDashboard() {
    return this.dashboardService.getDashboardOverview();
  }

  @Get('sales')
  @ApiOperation({ summary: 'Get Sales Statistics' })
  getSales() {
    return this.dashboardService.getSalesChart();
  }

  @Get('orders')
  @ApiOperation({ summary: 'Get Recent Orders' })
  getOrders() {
    return this.dashboardService.getRecentOrders();
  }

  @Get('top-products')
  @ApiOperation({ summary: 'Get Top Selling Products' })
  getTopProducts() {
    return this.dashboardService.getTopProducts();
  }
  
  @Get('low-stock')
  @ApiOperation({ summary: 'Get Low Stock Products' })
  getLowStock() {
    return this.dashboardService.getLowStockProducts();
  }
}
