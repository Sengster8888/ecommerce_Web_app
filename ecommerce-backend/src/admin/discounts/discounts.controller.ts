import { Controller, Get, Post, Patch, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';

@ApiTags('Admin - Discounts')
@ApiBearerAuth()
@Controller('admin/discounts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class DiscountsController {
  @Get()
  @ApiOperation({ summary: 'List all discounts' })
  getAll() { return []; }

  @Post()
  @ApiOperation({ summary: 'Create discount' })
  create() { return { message: 'Created' }; }

  @Patch(':id')
  @ApiOperation({ summary: 'Update discount' })
  update(@Param('id') id: string) { return { message: 'Updated' }; }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete discount' })
  remove(@Param('id') id: string) { return { message: 'Deleted' }; }
}
