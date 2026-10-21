import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ConfigModule } from '@nestjs/config';
import { MailModule } from './mail/mail.module.js';
import { ThrottlerModule } from '@nestjs/throttler';
import { CategoriesModule } from './categories/categories.module.js';
import { ProductsModule } from './products/products.module.js';
import { CartsModule } from './carts/carts.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { AdminOrdersModule } from './admin-orders/admin-orders.module.js';
import { TelegramModule } from './telegram/telegram.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { OrderTrackingModule } from './order-tracking/order-tracking.module.js';
import { DiscountsModule } from './discounts/discounts.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { AddressesModule } from './addresses/addresses.module.js';
import { WishlistsModule } from './wishlists/wishlists.module.js';
import { AdminModule } from './admin/admin.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 5,
    }]),
    HealthModule, 
    AuthModule,
    MailModule,
    CategoriesModule,
    ProductsModule,
    CartsModule,
    OrdersModule,
    AdminOrdersModule,
    TelegramModule,
    PaymentsModule,
    OrderTrackingModule,
    DiscountsModule,
    ReviewsModule,
    AddressesModule,
    WishlistsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
