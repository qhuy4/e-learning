import { TriangleAlert } from "lucide-react";

export function CourseSuspensionNotice() {
  return (
    <aside className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-300" />
      <div>
        <p className="font-semibold">Khóa học đang bị đình chỉ</p>
        <p className="text-sm">Khóa học đã ngừng mở bán. Bạn vẫn có thể tiếp tục học trên phiên bản đã ghi danh.</p>
      </div>
    </aside>
  );
}
