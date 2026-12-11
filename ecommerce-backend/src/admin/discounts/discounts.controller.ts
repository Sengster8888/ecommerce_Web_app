import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { DiscountsService } from '../../discounts/discounts.service.js';
import { CreateDiscountDto } from '../../discounts/dto/create-discount.dto.js';
import { UpdateDiscountDto } from '../../discounts/dto/update-discount.dto.js';

@ApiTags('Admin - Discounts')
@ApiBearerAuth()
@Controller('admin/discounts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class DiscountsController {
  constructor(private readonly discountsService: DiscountsService) {}

  @Get()
  @ApiOperation({ summary: 'List all discounts' })
  async getAll() {
    const discounts = await this.discountsService.findAllDiscounts();
    return discounts.map((d: any) => ({
      ...d,
      id: d.id.toString(),
      value: Number(d.value),
      maxDiscountAmount: d.maxDiscountAmount ? Number(d.maxDiscountAmount) : null,
      minimumOrderAmount: Number(d.minimumOrderAmount),
      discountProducts: d.discountProducts?.map((dp: any) => ({
        ...dp,
        discountId: dp.discountId.toString(),
        productId: dp.productId.toString(),
      })),
      discountCategories: d.discountCategories?.map((dc: any) => ({
        ...dc,
        discountId: dc.discountId.toString(),
        categoryId: dc.categoryId.toString(),
      })),
    }));
  }

  @Post()
  @ApiOperation({ summary: 'Create discount' })
  async create(@Body() dto: CreateDiscountDto) {
    const discount = await this.discountsService.createDiscount(dto);
    return {
      ...discount,
      id: discount.id.toString(),
      value: Number(discount.value),
      maxDiscountAmount: discount.maxDiscountAmount ? Number(discount.maxDiscountAmount) : null,
      minimumOrderAmount: Number(discount.minimumOrderAmount),
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update discount' })
  async update(@Param('id') id: string, @Body() dto: UpdateDiscountDto) {
    const updated = await this.discountsService.updateDiscount(BigInt(id), dto);
    return {
      ...updated,
      id: updated.id.toString(),
      value: Number(updated.value),
      maxDiscountAmount: updated.maxDiscountAmount ? Number(updated.maxDiscountAmount) : null,
      minimumOrderAmount: Number(updated.minimumOrderAmount),
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete discount' })
  async remove(@Param('id') id: string) {
    return this.discountsService.deleteDiscount(BigInt(id));
  }
}

