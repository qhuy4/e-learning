import { renderEmail } from '@/common/utils/email-template.util';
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
  const header = {
    section: 'Chương trình giảng viên',
    name: payload.name || 'bạn',
  };

  switch (template) {
    case InstructorEmailTemplate.APPLICATION_LINK:
      return {
        subject: 'Hoàn tất đơn đăng ký giảng viên - PiEMind',
        html: renderEmail({
          ...header,
          title: 'Mời bạn hoàn tất đơn đăng ký giảng viên',
          message:
            'Cảm ơn bạn đã quan tâm đến chương trình giảng viên của PiEMind. Vui lòng điền hồ sơ và tải lên chứng chỉ bằng nút bên dưới.',
          action: { label: 'Điền đơn đăng ký', url: payload.applicationUrl },
          note: `Liên kết có hiệu lực trong ${payload.expiresIn ?? '24 giờ'} và chỉ dùng được một lần.`,
        }),
      };

    case InstructorEmailTemplate.APPLICATION_RECEIVED:
      return {
        subject: 'Đã nhận đơn đăng ký giảng viên - PiEMind',
        html: renderEmail({
          ...header,
          title: 'Đã nhận đơn đăng ký của bạn',
          message:
            'Hồ sơ giảng viên của bạn đã được gửi tới đội ngũ PiEMind. Chúng tôi sẽ xem xét và phản hồi qua email này.',
        }),
      };

    case InstructorEmailTemplate.APPLICATION_NEEDS_INFORMATION:
      return {
        subject: 'Cần bổ sung thông tin đơn giảng viên - PiEMind',
        html: renderEmail({
          ...header,
          title: 'Cần bổ sung thông tin',
          message:
            'Hồ sơ giảng viên của bạn cần bổ sung thông tin trước khi tiếp tục xét duyệt.',
          detail: {
            type: 'reason',
            label: 'Thông tin cần bổ sung',
            value: payload.reason ?? '',
          },
          action: { label: 'Cập nhật hồ sơ', url: payload.applicationUrl },
        }),
      };

    case InstructorEmailTemplate.APPLICATION_REJECTED:
      return {
        subject: 'Kết quả đơn đăng ký giảng viên - PiEMind',
        html: renderEmail({
          ...header,
          title: 'Đơn đăng ký chưa được chấp thuận',
          message:
            'Cảm ơn bạn đã dành thời gian cho chương trình giảng viên. Hiện tại hồ sơ của bạn chưa phù hợp để tiếp tục.',
          detail: {
            type: 'reason',
            label: 'Lý do',
            value: payload.reason ?? '',
          },
          note: 'Bạn có thể đăng ký lại sau 24 giờ kể từ thời điểm hồ sơ bị từ chối.',
        }),
      };

    case InstructorEmailTemplate.APPLICATION_APPROVED:
      return {
        subject: 'Chúc mừng! Hồ sơ giảng viên đã được duyệt - PiEMind',
        html: renderEmail({
          ...header,
          title: 'Hồ sơ giảng viên đã được duyệt',
          message:
            'Hồ sơ giảng viên của bạn đã được duyệt. Bạn có thể bắt đầu nhận học viên trên PiEMind.',
        }),
      };

    case InstructorEmailTemplate.ACTIVATION_LINK:
      return {
        subject: 'Kích hoạt tài khoản giảng viên - PiEMind',
        html: renderEmail({
          ...header,
          title: 'Kích hoạt tài khoản giảng viên',
          message:
            'Hồ sơ giảng viên của bạn đã được duyệt. Vui lòng kích hoạt tài khoản để bắt đầu.',
          action: { label: 'Kích hoạt tài khoản', url: payload.activationUrl },
          note: `Liên kết có hiệu lực trong ${payload.expiresIn ?? '7 ngày'} và chỉ dùng được một lần.`,
        }),
      };
  }
}
