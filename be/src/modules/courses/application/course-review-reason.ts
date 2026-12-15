import { BadRequestException } from '@nestjs/common';

export function requireCourseRejectionReason(value: unknown): string {
  const reason = typeof value === 'string' ? value.trim() : '';
  if (!reason || reason.length > 1000) {
    throw new BadRequestException('Lý do từ chối phải có từ 1 đến 1000 ký tự.');
  }
  return reason;
}
