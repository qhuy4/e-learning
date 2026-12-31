import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { piemindEmailAttachments } from '@/common/mail/piemind-email';
import { renderEmail } from '@/common/utils/email-template.util';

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
    const html = renderEmail({
      section: 'Khoá học',
      title: 'Khoá học của bạn đã được duyệt',
      name: ctx.recipientName,
      message: `Quản trị viên đã duyệt và xuất bản khoá học “${ctx.courseTitle ?? ''}”. Học viên đã có thể xem và đăng ký khoá học.`,
      action: { label: 'Quản lý khoá học', url: ctx.courseUrl },
    });
    await this.send(ctx.recipientEmail, 'Khoá học đã được duyệt — PiEMind', html);
  }

  async sendCourseRejected(ctx: EmailContext): Promise<void> {
    const html = renderEmail({
      section: 'Khoá học',
      title: 'Khoá học chưa được duyệt',
      name: ctx.recipientName,
      message: `Khoá học “${ctx.courseTitle ?? ''}” chưa được duyệt. Bạn có thể chỉnh sửa và gửi lại yêu cầu duyệt.`,
      detail: { type: 'reason', label: 'Lý do', value: ctx.reason ?? '' },
      action: { label: 'Chỉnh sửa khoá học', url: ctx.courseUrl },
    });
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
    const html = renderEmail({
      section: 'Đơn hàng',
      title: 'Thanh toán thành công',
      name: ctx.recipientName,
      message: `Chúng tôi đã nhận được thanh toán cho đơn hàng #${ctx.orderId}. Bạn có thể bắt đầu học ngay bây giờ.`,
      detail: {
        type: 'amount',
        label: 'Số tiền đã thanh toán',
        value: `${ctx.amount.toLocaleString('vi-VN')} ${ctx.currency}`,
      },
      action: { label: 'Xem đơn hàng', url: ctx.orderUrl },
    });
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
    const html = renderEmail({
      section: 'Đơn hàng',
      title: 'Hoàn tiền thành công',
      name: ctx.recipientName,
      message: `Đơn hàng #${ctx.orderId} đã được hoàn tiền.`,
      detail: {
        type: 'amount',
        label: 'Số tiền đã hoàn',
        value: `${ctx.amount.toLocaleString('vi-VN')} ${ctx.currency}`,
      },
      action: { label: 'Xem chi tiết', url: ctx.orderUrl },
      note: 'Tiền sẽ về tài khoản trong 3–7 ngày làm việc.',
    });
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
    const html = renderEmail({
      section: 'Chương trình giảng viên',
      title,
      name: ctx.recipientName,
      message: ctx.approved
        ? 'Chúc mừng bạn! Bạn có thể bắt đầu tạo khoá học và nhận lớp.'
        : 'Bạn có thể bổ sung và gửi lại hồ sơ.',
      detail: ctx.approved
        ? undefined
        : { type: 'reason', label: 'Lý do', value: ctx.reason ?? '' },
      action: {
        label: ctx.approved ? 'Tới trang Giảng viên' : 'Cập nhật hồ sơ',
        url: ctx.profileUrl,
      },
    });
    await this.send(ctx.recipientEmail, `${title} — PiEMind`, html);
  }

  async sendUserBlocked(ctx: {
    recipientEmail: string;
    recipientName: string;
    reason?: string | null;
  }): Promise<void> {
    const html = renderEmail({
      section: 'Tài khoản',
      title: 'Tài khoản của bạn bị tạm khoá',
      name: ctx.recipientName,
      message:
        'Tài khoản của bạn đã bị tạm khoá do vi phạm điều khoản sử dụng.',
      detail: { type: 'reason', label: 'Lý do', value: ctx.reason ?? '' },
      note: 'Vui lòng liên hệ bộ phận hỗ trợ để được giải đáp.',
    });
    await this.send(ctx.recipientEmail, 'Tài khoản bị tạm khoá — PiEMind', html);
  }

  async sendUserUnblocked(ctx: {
    recipientEmail: string;
    recipientName: string;
  }): Promise<void> {
    const html = renderEmail({
      section: 'Tài khoản',
      title: 'Tài khoản đã được mở lại',
      name: ctx.recipientName,
      message:
        'Tài khoản của bạn đã được mở lại và có thể sử dụng bình thường.',
    });
    await this.send(ctx.recipientEmail, 'Tài khoản đã mở lại — PiEMind', html);
  }

  // ---------- INTERNAL ----------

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
        attachments: piemindEmailAttachments(html),
      });
      this.logger.log(`Mail sent: ${subject} → ${to}`);
    } catch (err) {
      this.logger.error(
        `Send mail failed: ${(err as Error).message}`,
      );
    }
  }
}
