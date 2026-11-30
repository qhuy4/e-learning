import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface EmailContext {
  recipientEmail: string;
  recipientName: string;
  courseTitle?: string;
  courseUrl?: string;
  reason?: string | null;
}

@Injectable()
export class NotificationMailService {
  private readonly logger = new Logger(NotificationMailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = this.configService.get<number>('SMTP_PORT', 587);
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(`NotificationMailService ready (host=${host})`);
    } else {
      this.logger.warn(
        'SMTP chưa cấu hình — mail thông báo sẽ chỉ log ra console.',
      );
    }
  }

  async sendCourseApproved(ctx: EmailContext): Promise<void> {
    const html = this.layout(
      '🎉 Khoá học của bạn đã được duyệt',
      `Xin chào <b>${ctx.recipientName}</b>,<br><br>
       Khoá học <b>"${ctx.courseTitle ?? ''}"</b> đã được quản trị viên duyệt và chính thức xuất bản trên hệ thống.
       Học viên đã có thể nhìn thấy và đăng ký.<br><br>
       ${ctx.courseUrl ? this.button('Quản lý khoá học', ctx.courseUrl) : ''}`,
    );
    await this.send(ctx.recipientEmail, 'Khoá học đã được duyệt — PiEMind', html);
  }

  async sendCourseRejected(ctx: EmailContext): Promise<void> {
    const html = this.layout(
      'Khoá học chưa được duyệt',
      `Xin chào <b>${ctx.recipientName}</b>,<br><br>
       Khoá học <b>"${ctx.courseTitle ?? ''}"</b> chưa được duyệt.<br>
       ${ctx.reason ? `<b>Lý do:</b> ${ctx.reason}<br>` : ''}
       <br>Bạn có thể chỉnh sửa và gửi lại yêu cầu duyệt.<br><br>
       ${ctx.courseUrl ? this.button('Chỉnh sửa khoá học', ctx.courseUrl) : ''}`,
    );
    await this.send(ctx.recipientEmail, 'Khoá học bị từ chối — PiEMind', html);
  }

  async sendPaymentSucceeded(ctx: {
    recipientEmail: string;
    recipientName: string;
    orderId: number;
    amount: number;
    currency: string;
    orderUrl?: string;
  }): Promise<void> {
    const html = this.layout(
      'Thanh toán thành công',
      `Xin chào <b>${ctx.recipientName}</b>,<br><br>
       Chúng tôi đã nhận được thanh toán cho đơn hàng <b>#${ctx.orderId}</b> với số tiền
       <b>${ctx.amount.toLocaleString('vi-VN')} ${ctx.currency}</b>.<br>
       Bạn có thể bắt đầu học ngay bây giờ.<br><br>
       ${ctx.orderUrl ? this.button('Xem đơn hàng', ctx.orderUrl) : ''}`,
    );
    await this.send(ctx.recipientEmail, 'Thanh toán thành công — PiEMind', html);
  }

  async sendOrderRefunded(ctx: {
    recipientEmail: string;
    recipientName: string;
    orderId: number;
    amount: number;
    currency: string;
    orderUrl?: string;
  }): Promise<void> {
    const html = this.layout(
      'Hoàn tiền thành công',
      `Xin chào <b>${ctx.recipientName}</b>,<br><br>
       Đơn hàng <b>#${ctx.orderId}</b> đã được hoàn tiền
       <b>${ctx.amount.toLocaleString('vi-VN')} ${ctx.currency}</b>.<br>
       Thời gian tiền về tài khoản: 3–7 ngày làm việc.<br><br>
       ${ctx.orderUrl ? this.button('Xem chi tiết', ctx.orderUrl) : ''}`,
    );
    await this.send(ctx.recipientEmail, 'Hoàn tiền thành công — PiEMind', html);
  }

  async sendTeacherReviewed(ctx: {
    recipientEmail: string;
    recipientName: string;
    approved: boolean;
    reason?: string | null;
    profileUrl?: string;
  }): Promise<void> {
    const title = ctx.approved
      ? 'Hồ sơ giảng viên đã được duyệt'
      : 'Hồ sơ giảng viên chưa được duyệt';
    const body = ctx.approved
      ? `Chúc mừng <b>${ctx.recipientName}</b>! Hồ sơ giảng viên của bạn đã được duyệt.<br>
         Bạn có thể bắt đầu tạo khoá học và nhận lớp.<br><br>
         ${ctx.profileUrl ? this.button('Tới trang Giảng viên', ctx.profileUrl) : ''}`
      : `Xin chào <b>${ctx.recipientName}</b>,<br><br>
         Hồ sơ giảng viên của bạn chưa được duyệt.<br>
         ${ctx.reason ? `<b>Lý do:</b> ${ctx.reason}<br>` : ''}
         <br>Bạn có thể bổ sung và gửi lại hồ sơ.<br><br>
         ${ctx.profileUrl ? this.button('Cập nhật hồ sơ', ctx.profileUrl) : ''}`;
    const html = this.layout(title, body);
    await this.send(ctx.recipientEmail, `${title} — PiEMind`, html);
  }

  async sendUserBlocked(ctx: {
    recipientEmail: string;
    recipientName: string;
    reason?: string | null;
  }): Promise<void> {
    const html = this.layout(
      'Tài khoản của bạn bị tạm khoá',
      `Xin chào <b>${ctx.recipientName}</b>,<br><br>
       Tài khoản của bạn đã bị tạm khoá do vi phạm điều khoản sử dụng.<br>
       ${ctx.reason ? `<b>Lý do:</b> ${ctx.reason}<br>` : ''}
       <br>Vui lòng liên hệ bộ phận hỗ trợ để được giải đáp.`
    );
    await this.send(ctx.recipientEmail, 'Tài khoản bị tạm khoá — PiEMind', html);
  }

  async sendUserUnblocked(ctx: {
    recipientEmail: string;
    recipientName: string;
  }): Promise<void> {
    const html = this.layout(
      'Tài khoản đã được mở lại',
      `Xin chào <b>${ctx.recipientName}</b>,<br><br>
       Tài khoản của bạn đã được mở lại và có thể sử dụng bình thường.`
    );
    await this.send(ctx.recipientEmail, 'Tài khoản đã mở lại — PiEMind', html);
  }

  // ---------- INTERNAL ----------

  private layout(title: string, bodyHtml: string): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #f38181; margin-bottom: 16px;">${title}</h2>
        <div style="font-size: 15px; line-height: 1.6; color: #333;">${bodyHtml}</div>
        <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
          Email tự động từ PiEMind. Vui lòng không trả lời email này.
        </p>
      </div>
    `;
  }

  private button(label: string, url: string): string {
    return `<a href="${url}" style="background:#f38181; color:white; padding:12px 24px; border-radius:999px; text-decoration:none; font-weight:bold;">${label}</a>`;
  }

  private async send(to: string, subject: string, html: string) {
    if (!this.transporter) {
      this.logger.warn(`[SMTP disabled] would send "${subject}" to ${to}`);
      return;
    }
    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>(
          'MAIL_FROM',
          `"PiEMind" <${this.configService.get<string>('SMTP_USER')}>`,
        ),
        to,
        subject,
        html,
      });
      this.logger.log(`Mail sent: ${subject} → ${to}`);
    } catch (err) {
      this.logger.error(
        `Send mail failed: ${(err as Error).message}`,
      );
    }
  }
}
