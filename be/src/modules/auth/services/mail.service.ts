import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { emailButton, piemindEmailAttachments, renderPiEMindEmail } from '@/common/mail/piemind-email';
import {
  clientBaseUrl,
  instructorBaseUrl,
} from '@/common/utils/frontend-url.util';

/**
 * Cổng nhận email đặt lại mật khẩu: app học viên hay cổng giảng viên.
 * Giá trị này quyết định domain + đường dẫn link trong email.
 */
export type ResetAudience = 'client' | 'instructor';

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const rawPass = this.configService.get<string>('SMTP_PASS');
    const isGmail =
      user?.toLowerCase().endsWith('@gmail.com') ||
      user?.toLowerCase().endsWith('@googlemail.com');
    const pass = isGmail ? rawPass?.replace(/\s+/g, '') : rawPass;
    const host =
      this.configService.get<string>('SMTP_HOST')?.trim() ||
      (user && isGmail ? 'smtp.gmail.com' : '');
    const port = Number(this.configService.get<string>('SMTP_PORT', '587')) || 587;
    const secureConfig = this.configService.get<string>('SMTP_SECURE');
    const secure = secureConfig ? secureConfig === 'true' : port === 465;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        requireTLS: !secure && port === 587,
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
      this.logger.log(`SMTP Mail Transporter đã được cấu hình với host: ${host}`);
    } else {
      this.logger.warn(
        'Chưa cấu hình SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS). Email sẽ không được gửi.',
      );
    }
  }

  async onModuleInit(): Promise<void> {
    if (!this.transporter) return;

    try {
      await this.transporter.verify();
      this.logger.log('SMTP connection verified successfully.');
    } catch (error) {
      this.logger.error(
        `SMTP connection verification failed: ${(error as Error).message}`,
      );
    }
  }

  async sendHtml(email: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      throw new Error(
        'SMTP chưa được cấu hình. Thêm SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS và MAIL_FROM vào be/.env.',
      );
    }

    await this.transporter.sendMail({
      from: this.configService.get<string>(
        'MAIL_FROM',
        `"PiEMind" <${this.configService.get<string>('SMTP_USER')}>`,
      ),
      to: email,
      subject,
      html,
      attachments: piemindEmailAttachments(html),
    });
  }

  async sendEmailVerification(email: string, token: string): Promise<void> {
    // N3: mặc định phải là domain thật khi chạy production (env thiếu thì
    // email vẫn đúng), chỉ dev local mới dùng localhost.
    const frontendUrl = clientBaseUrl();
    const verificationUrl = `${frontendUrl.replace(/\/$/, '')}/student/verify-email?token=${encodeURIComponent(token)}`;
    const htmlContent = renderPiEMindEmail(
      'Xác minh địa chỉ email',
      `<p>Cảm ơn bạn đã đăng ký PiEMind. Vui lòng xác minh địa chỉ email để kích hoạt tài khoản.</p>
      ${emailButton('Xác minh email', verificationUrl, true)}
      <p>Liên kết có hiệu lực trong 24 giờ. Nếu bạn không tạo tài khoản, hãy bỏ qua email này.</p>`,
      'Bảo mật tài khoản',
    );

    if (!this.transporter) {
      this.logger.warn(`Email verification link for ${email}: ${verificationUrl}`);
      return;
    }

    await this.sendHtml(email, 'Xác minh email — PiEMind', htmlContent);
  }

  async sendPasswordReset(
    email: string,
    token: string,
    audience: ResetAudience = 'client',
  ): Promise<void> {
    const isInstructorPortal = audience === 'instructor';
    const frontendUrl = isInstructorPortal ? instructorBaseUrl() : clientBaseUrl();
    const resetPath = isInstructorPortal
      ? '/reset-password'
      : '/student/reset-password';
    const resetUrl = `${frontendUrl.replace(/\/$/, '')}${resetPath}?token=${encodeURIComponent(token)}`;
    const htmlContent = renderPiEMindEmail(
      'Đặt lại mật khẩu',
      `<p>PiEMind đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
      ${emailButton('Đặt lại mật khẩu', resetUrl, true)}
      <p>Liên kết có hiệu lực trong 1 giờ. Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email.</p>`,
      'Bảo mật tài khoản',
    );

    if (!this.transporter) {
      this.logger.warn(`Password reset link for ${email}: ${resetUrl}`);
      return;
    }

    await this.sendHtml(email, 'Đặt lại mật khẩu — PiEMind', htmlContent);
  }
}
