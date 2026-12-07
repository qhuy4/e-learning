import { useMutation } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@fe/components/ui/button";
import { adminCourseService } from "../services/admin-course.service";

const clientUrl = import.meta.env.VITE_CLIENT_URL ?? "http://localhost:5173";

export function CoursePreviewButton({ courseId }: { courseId: string }) {
  const preview = useMutation({
    mutationFn: () => adminCourseService.createPreviewToken(courseId),
  });

  const openPreview = async () => {
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.opener = null;
      tab.document.title = "Đang mở bản xem thử";
      tab.document.body.textContent = "Đang mở bản xem thử khóa học…";
    }
    try {
      const token = await preview.mutateAsync();
      const url = new URL(
        "/courses/preview/" + encodeURIComponent(token),
        clientUrl,
      );
      if (tab && !tab.closed) tab.location.replace(url.href);
      else
        toast.info("Trình duyệt chưa mở tab xem thử.", {
          action: {
            label: "Mở bản xem thử",
            onClick: () =>
              window.open(url.href, "_blank", "noopener,noreferrer"),
          },
        });
    } catch {
      tab?.close();
      toast.error("Không mở được bản xem thử khóa học. Vui lòng thử lại.");
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={preview.isPending}
      onClick={() => void openPreview()}
    >
      <Eye className="size-4" aria-hidden />{" "}
      {preview.isPending ? "Đang mở…" : "Xem thử khóa học"}
    </Button>
  );
}
