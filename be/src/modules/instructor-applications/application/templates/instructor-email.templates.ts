import { emailButton, escapeEmailHtml, renderPiEMindEmail } from '@/common/mail/piemind-email';
import { InstructorEmailTemplate } from '@/modules/instructor-applications/domain/enums/instructor-email-template.enum';

export interface InstructorEmailPayload {
  name?: string;
  applicationUrl?: string;
  activationUrl?: string;
  reason?: string;
  expiresIn?: string;
}

export function renderInstructorEmail(
  template: InstructorEmailTemplate,
  payload: InstructorEmailPayload,
): { subject: string; html: string } {
  const name = escapeEmailHtml(payload.name?.trim() || 'bạn');
  const reason = payload.reason?.trim();
  const details = reason
    ? `<p style="padding:12px 16px;background:#fcf7f7;border-left:3px solid #9e3f42;"><strong>Ghi chú xét duyệt</strong><br>${escapeEmailHtml(reason).replace(/\r?\n/g, '<br>')}</p>`
    : '';
  const expires = (fallback: string) =>
    `<p>Liên kết chỉ sử dụng một lần và có hiệu lực trong <strong>${escapeEmailHtml(payload.expiresIn ?? fallback)}</strong>.</p>`;
  const render = (title: string, body: string) => ({
    subject: `${title} — PiEMind`,
    html: renderPiEMindEmail(title, `<p>Xin chào ${name},</p>${body}`, 'Chương trình giảng viên'),
  });

  switch (template) {
    case InstructorEmailTemplate.APPLICATION_LINK:
      return render('Hoàn tất hồ sơ đăng ký giảng viên',
        `<p>Cảm ơn bạn đã quan tâm đến chương trình giảng viên PiEMind. Vui lòng mở hồ sơ để bổ sung thông tin và tải lên chứng chỉ.</p>
        ${emailButton('Mở hồ sơ đăng ký', payload.applicationUrl, true)}${expires('24 giờ')}`,
      );
    case InstructorEmailTemplate.APPLICATION_RECEIVED:
      return render('Đã tiếp nhận hồ sơ đăng ký giảng viên',
        '<p>PiEMind đã nhận được hồ sơ của bạn. Đội ngũ xét duyệt sẽ xem xét và gửi kết quả đến địa chỉ email này.</p>',
      );
    case InstructorEmailTemplate.APPLICATION_NEEDS_INFORMATION:
      return render('Hồ sơ giảng viên cần bổ sung thông tin',
        `<p>Vui lòng bổ sung thông tin để PiEMind tiếp tục xét duyệt hồ sơ của bạn.</p>
        ${details}${emailButton('Cập nhật hồ sơ', payload.applicationUrl, true)}
        ${payload.applicationUrl ? expires('24 giờ') : ''}`,
      );
    case InstructorEmailTemplate.APPLICATION_REJECTED:
      return render('Hồ sơ giảng viên chưa được chấp thuận',
        `<p>Cảm ơn bạn đã dành thời gian chuẩn bị hồ sơ. Sau khi xem xét, PiEMind chưa thể chấp thuận hồ sơ lần này.</p>
        ${details}<p>Bạn có thể đăng ký lại sau 24 giờ kể từ thời điểm hồ sơ bị từ chối.</p>`,
      );
    case InstructorEmailTemplate.APPLICATION_APPROVED:
      return render('Hồ sơ giảng viên đã được duyệt',
        '<p>PiEMind đã chấp thuận hồ sơ giảng viên của bạn. Bạn có thể đăng nhập vào cổng giảng viên để bắt đầu sử dụng các tính năng dành cho giảng viên.</p>',
      );
    case InstructorEmailTemplate.ACTIVATION_LINK:
      return render('Kích hoạt tài khoản giảng viên',
        `<p>Hồ sơ giảng viên của bạn đã được duyệt. Hãy kích hoạt tài khoản để truy cập cổng giảng viên.</p>
        ${emailButton('Kích hoạt tài khoản', payload.activationUrl, true)}${expires('7 ngày')}`,
      );
  }
}
