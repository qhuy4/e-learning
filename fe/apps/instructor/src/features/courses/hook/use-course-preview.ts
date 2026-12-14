import { toast } from "sonner";
import { getErrorMessage } from "@/shared/utils/error";
import { useCreatePreviewToken } from "./use-courses";

const CLIENT_URL = import.meta.env.VITE_CLIENT_URL ?? "http://localhost:5173";
const OPENING_MESSAGE = "Đang mở bản xem trước…";

export function useCoursePreview() {
  const { mutateAsync: createPreviewToken, isPending: isPreviewing } = useCreatePreviewToken();

  const openPreview = async (courseId: string) => {
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      toast.error("Hãy cho phép mở tab mới để xem thử khóa học.");
      return;
    }

    tab.opener = null;
    tab.document.title = OPENING_MESSAGE;
    tab.document.body.textContent = OPENING_MESSAGE;
    const toastId = toast.loading(OPENING_MESSAGE);

    try {
      const { token } = await createPreviewToken(courseId);
      if (!tab.closed) {
        tab.location.replace(`${CLIENT_URL}/courses/preview/${encodeURIComponent(token)}`);
      }
      toast.dismiss(toastId);
    } catch (error) {
      tab.close();
      toast.error(getErrorMessage(error), { id: toastId });
    }
  };

  return { openPreview, isPreviewing };
}
