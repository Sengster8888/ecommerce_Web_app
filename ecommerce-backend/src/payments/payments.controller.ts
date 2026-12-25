import { 
  Controller, 
  Post, 
  Get, 
  Patch,
  Body, 
  Param, 
  Req,
  UseGuards, 
  HttpCode, 
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PaymentsService } from './services/payments.service.js';
import { InitiatePaymentDto } from './dto/initiate-payment.dto.js';
import { SimulateCallbackDto } from './dto/simulate-callback.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // 1. Create/Initiate/Retrieve a payment attempt for an order (Customer/Admin)
  // Implements internal caching - will safely reuse existing unexpired QR
  @UseGuards(JwtAuthGuard)
  @Post()
  async initiate(@Req() req: Request, @Body() dto: InitiatePaymentDto) {
    const user = req.user as { id: string; role: string };
    return this.paymentsService.initiatePayment(BigInt(dto.orderId), user);
  }

  // 2. Query Payment Status (Customer owner / Admin)
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getStatus(@Req() req: Request, @Param('id') id: string) {
    const user = req.user as { id: string; role: string };
    return this.paymentsService.getPaymentStatus(BigInt(id), user);
  }

  // 3. Mark COD Payment as PAID upon delivery (Admin Only)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Patch(':id/capture')
  async captureCod(@Param('id') id: string) {
    return this.paymentsService.captureCodPayment(BigInt(id));
  }

  // 4. Webhook Simulator (Admin-only and disabled in production)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post(':id/simulate-webhook')
  @HttpCode(HttpStatus.OK)
  async simulateWebhook(
    @Param('id') id: string,
    @Body() dto: SimulateCallbackDto
  ) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Payment webhook simulator is disabled in production.');
    }
    return this.paymentsService.processPaymentCallback(BigInt(id), dto);
  }
}
