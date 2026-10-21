import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';

@ApiTags('Admin - Payments')
@ApiBearerAuth()
@Controller('admin/payments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class PaymentsController {
  @Get()
  @ApiOperation({ summary: 'Get all payment transactions' })
  getAll() { return []; }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment details' })
  getOne(@Param('id') id: string) { return { id }; }
}
