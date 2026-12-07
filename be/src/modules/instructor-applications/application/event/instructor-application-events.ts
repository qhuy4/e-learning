/**
 * Sự kiện domain của luồng đăng ký giảng viên (thay cho module `teacher` cũ).
 * Được publish bởi InstructorApplicationsService sau khi transaction commit,
 * module `notifications` lắng nghe để đẩy thông báo realtime.
 */
export class InstructorApplicationSubmittedEvent {
  constructor(
    public readonly applicationId: number,
    public readonly applicantName: string | null,
    public readonly applicantEmail: string,
    public readonly userId: number | null,
  ) {}
}

export class InstructorApplicationReviewedEvent {
  constructor(
    public readonly applicationId: number,
    public readonly userId: number | null,
    public readonly applicantEmail: string,
    public readonly applicantName: string | null,
    public readonly approved: boolean,
    public readonly reason: string | null,
    public readonly reviewerId: number | null,
  ) {}
}
