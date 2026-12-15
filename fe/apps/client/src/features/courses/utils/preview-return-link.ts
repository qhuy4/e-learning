const ADMIN_ROLE = 1;
const INSTRUCTOR_ROLE = 2;

export function getPreviewReturnLink(token: string, courseId: number | string) {
  const encodedPayload = token.split('.')[1];
  if (!encodedPayload) return;

  // The preview API validates the token. Its claims here only select the return link.
  try {
    const payload = JSON.parse(atob(encodedPayload.replace(/-/g, '+').replace(/_/g, '/')));
    if (payload?.type !== 'course_preview' || String(payload.courseId) !== String(courseId)) return;

    if (payload.role === ADMIN_ROLE) {
      const adminUrl = import.meta.env.VITE_ADMIN_URL ?? 'http://localhost:5174';
      return {
        href: new URL(`/courses/${courseId}`, adminUrl).href,
        label: 'Quay lại trang quản trị',
      };
    }

    if (payload.role === INSTRUCTOR_ROLE) {
      const instructorUrl = import.meta.env.VITE_INSTRUCTOR_URL ?? 'http://localhost:5175';
      return {
        href: new URL(`/courses/${courseId}/edit`, instructorUrl).href,
        label: 'Quay lại chỉnh sửa',
      };
    }
  } catch {
    return undefined;
  }
}
