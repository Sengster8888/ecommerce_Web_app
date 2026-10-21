import { Controller, Get, Post, Patch, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';

@ApiTags('Admin - Promo Codes')
@ApiBearerAuth()
@Controller('admin/promo-codes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class PromoCodesController {
  @Get()
  @ApiOperation({ summary: 'List all promo codes' })
  getAll() { return []; }

  @Post()
  @ApiOperation({ summary: 'Create promo code' })
  create() { return { message: 'Created' }; }

  @Patch(':id')
  @ApiOperation({ summary: 'Update promo code' })
  update(@Param('id') id: string) { return { message: 'Updated' }; }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete promo code' })
  remove(@Param('id') id: string) { return { message: 'Deleted' }; }
}
