import { Controller, Get, Patch, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';

@ApiTags('Admin - Customers')
@ApiBearerAuth()
@Controller('admin/customers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class CustomersController {
  @Get()
  @ApiOperation({ summary: 'List all customers' })
  getAll() {
    return { customers: [] };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get customer details' })
  getOne(@Param('id') id: string) {
    return { id, customer: {} };
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update customer status (e.g. suspend)' })
  updateStatus(@Param('id') id: string) {
    return { message: `Customer ${id} status updated` };
  }
}
