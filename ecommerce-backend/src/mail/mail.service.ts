import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly mailerService: MailerService) { }

  /**
   * Send OTP code to user's email
   * @param email Recipient email
   * @param otpCode 6-digit OTP code
   * @param purpose Purpose (REGISTER_VERIFY, PASSWORD_RESET)
   */
  async sendOtpEmail(email: string, otpCode: string, purpose: string): Promise<void> {
    let subject = 'Your OTP Verification Code';
    let actionText = 'verify your account';

    if (purpose === 'PASSWORD_RESET') {
      subject = 'Account Password Reset';
      actionText = 'reset your password';
    }

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OTP Verification</title>
</head>

<body style="
  margin: 0;
  padding: 0;
  background-color: #f5f7fb;
  font-family: Arial, 'Hanuman', sans-serif;
">

  <div style="
    width: 100%;
    padding: 40px 15px;
    box-sizing: border-box;
  ">

    <div style="
      max-width: 560px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 8px 30px rgba(0,0,0,0.06);
    ">

      <!-- Header -->
      <div style="
        padding: 32px 30px;
        text-align: center;
        background: linear-gradient(135deg, #2563eb, #4f46e5);
      ">

        <div style="
          width: 52px;
          height: 52px;
          line-height: 52px;
          margin: 0 auto 15px;
          border-radius: 14px;
          background-color: rgba(255,255,255,0.18);
          color: #ffffff;
          font-size: 24px;
          font-weight: bold;
        ">
          CE
        </div>

        <h1 style="
          margin: 0;
          color: #ffffff;
          font-size: 22px;
          font-weight: 700;
        ">
          Cambodia E-Commerce
        </h1>

        <p style="
          margin: 8px 0 0;
          color: rgba(255,255,255,0.85);
          font-size: 13px;
        ">
          Secure account verification
        </p>

      </div>

      <!-- Content -->
      <div style="
        padding: 38px 35px;
        color: #1f2937;
      ">

        <p style="
          margin: 0 0 10px;
          font-size: 16px;
          font-weight: 600;
        ">
          Hello,
        </p>

        <p style="
          margin: 0;
          color: #6b7280;
          font-size: 14px;
          line-height: 1.7;
        ">
          You requested a verification code to
          <strong style="color: #111827;">
            ${actionText}
          </strong>
          in E-Commerce.
        </p>

        <!-- OTP Section -->
        <div style="
          margin: 32px 0;
          padding: 25px;
          text-align: center;
          background-color: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
        ">

          <p style="
            margin: 0 0 12px;
            color: #6b7280;
            font-size: 13px;
          ">
            Your verification code
          </p>

          <div style="
            display: inline-block;
            padding: 14px 25px;
            background-color: #ffffff;
            border: 2px solid #2563eb;
            border-radius: 12px;
            color: #2563eb;
            font-size: 32px;
            font-weight: 700;
            letter-spacing: 7px;
          ">
            ${otpCode}
          </div>

          <p style="
            margin: 14px 0 0;
            color: #9ca3af;
            font-size: 12px;
          ">
            This code will expire in 5 minutes.
          </p>

        </div>

        <!-- Security Notice -->
        <div style="
          padding: 15px 17px;
          background-color: #fff7ed;
          border-left: 4px solid #f97316;
          border-radius: 8px;
        ">

          <p style="
            margin: 0;
            color: #9a3412;
            font-size: 12px;
            line-height: 1.6;
          ">
            <strong>Security notice:</strong>
            Never share this verification code with anyone.
            Our team will never ask you for your OTP.
          </p>

        </div>

        <p style="
          margin: 28px 0 0;
          color: #6b7280;
          font-size: 13px;
          line-height: 1.6;
        ">
          If you did not request this code, you can safely ignore this email.
        </p>

      </div>

      <!-- Footer -->
      <div style="
        padding: 22px 30px;
        text-align: center;
        background-color: #f8fafc;
        border-top: 1px solid #eef0f3;
      ">

        <p style="
          margin: 0;
          color: #9ca3af;
          font-size: 11px;
          line-height: 1.6;
        ">
          This is an automated message from
          <strong>Cambodia E-Commerce System</strong>.
          <br>
          Please do not reply to this email.
        </p>

        <p style="
          margin: 10px 0 0;
          color: #c0c4cc;
          font-size: 10px;
        ">
          © ${new Date().getFullYear()} E-Commerce
        </p>

      </div>

    </div>

  </div>

</body>
</html>
`;


    try {
      await this.mailerService.sendMail({
        to: email,
        subject: subject,
        html: htmlContent,
      });
      this.logger.log(`[EMAIL DISPATCH] Sent OTP for ${purpose} to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${email}`, error);
      throw new InternalServerErrorException('Failed to send OTP email! Please try again.');
    }
  }

  private wrapBrandedHtml(title: string, subtitle: string, bodyHtml: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f5f7fb;font-family:Arial,'Hanuman',sans-serif;">
  <div style="width:100%;padding:32px 15px;box-sizing:border-box;">
    <div style="max-width:600px;margin:0 auto;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.06);">
      <div style="padding:28px 30px;text-align:center;background:linear-gradient(135deg,#2563eb,#4f46e5);">
        <h1 style="margin:0;color:#ffffff;font-size:21px;font-weight:700;">${title}</h1>
        <p style="margin:8px 0 0;color:rgba(255,255,255,0.88);font-size:13px;">${subtitle}</p>
      </div>
      <div style="padding:32px 30px;color:#1f2937;font-size:14px;line-height:1.6;">
        ${bodyHtml}
      </div>
      <div style="padding:20px 30px;text-align:center;background-color:#f8fafc;border-top:1px solid #eef0f3;">
        <p style="margin:0;color:#9ca3af;font-size:11px;">
          Automated notification from <strong>Cambodia E-Commerce</strong>. Please do not reply.
        </p>
        <p style="margin:8px 0 0;color:#c0c4cc;font-size:10px;">
          © ${new Date().getFullYear()} Cambodia E-Commerce
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  async sendOrderConfirmationEmail(params: {
    to: string;
    customerName: string;
    orderNumber: string;
    paymentMethod: string;
    subtotal: number;
    discountAmount: number;
    shippingFee: number;
    totalAmount: number;
    addressSummary?: string;
    items: Array<{
      productNameSnapshot: string;
      colorSnapshot?: string | null;
      sizeSnapshot?: string | null;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }>;
  }): Promise<void> {
    try {
      const rows = params.items
        .map((item) => {
          const variant = [item.colorSnapshot, item.sizeSnapshot].filter(Boolean).join(' / ');
          const variantHtml = variant
            ? `<div style="font-size:12px;color:#6b7280;">${variant}</div>`
            : '';
          return `
            <tr>
              <td style="padding:10px 8px;border-bottom:1px solid #eef0f3;">
                <strong>${item.productNameSnapshot}</strong>${variantHtml}
              </td>
              <td style="padding:10px 8px;border-bottom:1px solid #eef0f3;text-align:center;">${item.quantity}</td>
              <td style="padding:10px 8px;border-bottom:1px solid #eef0f3;text-align:right;">$${Number(item.lineTotal).toFixed(2)}</td>
            </tr>`;
        })
        .join('');

      const bodyHtml = `
        <p style="margin-top:0;">Hi <strong>${params.customerName}</strong>,</p>
        <p>Thank you for your order! Your order <strong>#${params.orderNumber}</strong> has been confirmed.</p>
        ${params.addressSummary ? `<p style="background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #eef0f3;"><strong>Delivery Address:</strong><br/>${params.addressSummary}</p>` : ''}
        <table style="width:100%;border-collapse:collapse;margin:18px 0;">
          <thead>
            <tr style="background:#f8fafc;color:#4b5563;font-size:12px;text-transform:uppercase;">
              <th style="padding:10px 8px;text-align:left;">Item</th>
              <th style="padding:10px 8px;text-align:center;">Qty</th>
              <th style="padding:10px 8px;text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="background:#f8fafc;padding:14px;border-radius:10px;border:1px solid #eef0f3;">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Subtotal:</span><strong>$${params.subtotal.toFixed(2)}</strong></div>
          ${params.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#059669;"><span>Discount:</span><strong>-$${params.discountAmount.toFixed(2)}</strong></div>` : ''}
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Shipping:</span><strong>${params.shippingFee === 0 ? 'FREE' : `$${params.shippingFee.toFixed(2)}`}</strong></div>
          <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid #e5e7eb;font-size:16px;"><span>Total (${params.paymentMethod.toUpperCase()}):</span><strong>$${params.totalAmount.toFixed(2)}</strong></div>
        </div>`;

      await this.mailerService.sendMail({
        to: params.to,
        subject: `Order Confirmed — #${params.orderNumber}`,
        html: this.wrapBrandedHtml(
          'Order Confirmed',
          `Order #${params.orderNumber}`,
          bodyHtml,
        ),
      });
      this.logger.log(`[EMAIL DISPATCH] Sent order confirmation for #${params.orderNumber} to ${params.to}`);
    } catch (error: any) {
      this.logger.warn(`Failed to send order confirmation email to ${params.to}: ${error.message}`);
    }
  }

  async sendPaymentReceiptEmail(params: {
    to: string;
    customerName: string;
    orderNumber: string;
    amount: number;
    paymentMethod: string;
    providerReference?: string | null;
    paidAt: Date;
  }): Promise<void> {
    try {
      const bodyHtml = `
        <p style="margin-top:0;">Hi <strong>${params.customerName}</strong>,</p>
        <p>We have received your payment for order <strong>#${params.orderNumber}</strong>.</p>
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;padding:16px;border-radius:10px;margin:18px 0;">
          <div style="margin-bottom:6px;"><strong>Amount Paid:</strong> $${params.amount.toFixed(2)} USD</div>
          <div style="margin-bottom:6px;"><strong>Method:</strong> ${params.paymentMethod.toUpperCase()}</div>
          ${params.providerReference ? `<div style="margin-bottom:6px;"><strong>Reference:</strong> ${params.providerReference}</div>` : ''}
          <div><strong>Paid At:</strong> ${params.paidAt.toUTCString()}</div>
        </div>
        <p>You can download your PDF invoice anytime from your Orders page.</p>`;

      await this.mailerService.sendMail({
        to: params.to,
        subject: `Payment Receipt — #${params.orderNumber}`,
        html: this.wrapBrandedHtml(
          'Payment Received',
          `Receipt for Order #${params.orderNumber}`,
          bodyHtml,
        ),
      });
      this.logger.log(`[EMAIL DISPATCH] Sent payment receipt for #${params.orderNumber} to ${params.to}`);
    } catch (error: any) {
      this.logger.warn(`Failed to send payment receipt email to ${params.to}: ${error.message}`);
    }
  }

  async sendOrderStatusUpdateEmail(params: {
    to: string;
    customerName: string;
    orderNumber: string;
    status: string;
    note?: string;
  }): Promise<void> {
    try {
      const bodyHtml = `
        <p style="margin-top:0;">Hi <strong>${params.customerName}</strong>,</p>
        <p>The status of your order <strong>#${params.orderNumber}</strong> has been updated.</p>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:16px;border-radius:10px;margin:18px 0;">
          <div style="font-size:12px;color:#4b5563;text-transform:uppercase;letter-spacing:0.05em;">New Status</div>
          <div style="font-size:20px;font-weight:700;color:#1d4ed8;margin-top:4px;">${params.status}</div>
          ${params.note ? `<p style="margin:10px 0 0;color:#374151;"><strong>Note:</strong> ${params.note}</p>` : ''}
        </div>
        <p>Thank you for shopping with Cambodia E-Commerce.</p>`;

      await this.mailerService.sendMail({
        to: params.to,
        subject: `Order #${params.orderNumber} is now ${params.status}`,
        html: this.wrapBrandedHtml(
          'Order Status Update',
          `Order #${params.orderNumber}`,
          bodyHtml,
        ),
      });
      this.logger.log(`[EMAIL DISPATCH] Sent status update (${params.status}) for #${params.orderNumber} to ${params.to}`);
    } catch (error: any) {
      this.logger.warn(`Failed to send order status update email to ${params.to}: ${error.message}`);
    }
  }
}
