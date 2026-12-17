export function canEditCourseContent(status?: number, publishedAt?: string | Date | null): boolean {
  return publishedAt == null && (Number(status) === 1 || Number(status) === 4);
}

export const courseContentReadOnlyMessage =
  "Chỉ có thể chỉnh sửa nội dung của bản nháp hoặc bản bị từ chối chưa từng xuất bản. Với khóa đã xuất bản, hãy tạo phiên bản mới.";
