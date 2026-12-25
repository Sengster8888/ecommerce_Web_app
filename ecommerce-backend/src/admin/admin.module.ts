import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard/dashboard.controller.js';
import { ProductsController } from './products/products.controller.js';
import { CategoriesController } from './categories/categories.controller.js';
import { CustomersController } from './customers/customers.controller.js';
import { DiscountsController } from './discounts/discounts.controller.js';
import { PromoCodesController } from './promo-codes/promo-codes.controller.js';
import { InventoryController } from './inventory/inventory.controller.js';
import { PaymentsController } from './payments/payments.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { DashboardService } from './dashboard/dashboard.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CloudinaryModule } from '../cloudinary/cloudinary.module.js';
import { DiscountsModule } from '../discounts/discounts.module.js';
import { PaymentsModule } from '../payments/payments.module.js';

@Module({
  imports: [AuthModule, CloudinaryModule, DiscountsModule, PaymentsModule],
  controllers: [
    DashboardController, 
    ProductsController, 
    CategoriesController, 
    CustomersController, 
    DiscountsController, 
    PromoCodesController, 
    InventoryController, 
    PaymentsController
  ],
  providers: [DashboardService, PrismaService]
})
export class AdminModule {}

