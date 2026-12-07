import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@fe/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@fe/components/ui/dialog";
import { Textarea } from "@fe/components/ui/textarea";
import { adminApi } from "@/shared/lib/axios";
import { adminCourseKeys } from "../hooks/use-admin-course";
import { CourseStatus, type AdminCourse } from "../types/admin-course";

type Action = "suspend" | "restore";
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function CourseModeration({ course }: { course: AdminCourse }) {
  const queryClient = useQueryClient();
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: (intent: Action) =>
      adminApi.patch("/courses/" + course.id + "/" + intent, {
        reason: reason.trim(),
      }),
    onSuccess: () => {
      setAction(null);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: adminCourseKeys.all });
    },
  });
  const open = (intent: Action) => {
    mutation.reset();
    setReason("");
    setAction(intent);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (action && reason.trim()) mutation.mutate(action);
  };
  const error = isAxiosError(mutation.error)
    ? mutation.error.response?.data?.error?.message
    : null;
  const history = course.moderationHistory ?? [];
  const old = course.suspendedAncestor;
  const suspended = Number(course.status) === CourseStatus.SUSPENDED;
  const published = Number(course.status) === CourseStatus.PUBLISHED;
  if (!published && !suspended && !old && !history.length) return null;

  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      {old && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="size-4" aria-hidden /> Phiên bản trước đã bị
            đình chỉ
          </h2>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">
            {old.reason ?? "Chưa có lý do được ghi nhận."}
          </p>
          <Link
            className="mt-2 inline-block text-sm font-medium underline"
            to={"/courses/" + old.id}
          >
            Xem phiên bản {old.version} · {old.title}
          </Link>
        </div>
      )}
      {(suspended || published || history.length > 0) && (
        <section className="space-y-3">
          {(suspended || published) && (
            <div
              className={
                suspended
                  ? "flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
                  : "flex justify-end"
              }
            >
              {suspended && (
                <div>
                  <h2 className="font-semibold">Khóa học đang bị đình chỉ</h2>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                    {course.suspensionReason ?? "Chưa có lý do được ghi nhận."}
                  </p>
                  {!course.canRestore && (
                    <p className="mt-1 text-sm">
                      Đã có phiên bản khác đang xuất bản.
                    </p>
                  )}
                </div>
              )}
              {published && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => open("suspend")}
                >
                  <ShieldAlert className="size-4" /> Đình chỉ khóa học
                </Button>
              )}
              {suspended && course.canRestore && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => open("restore")}
                >
                  Gỡ đình chỉ
                </Button>
              )}
            </div>
          )}
          {history.length > 0 && (
            <details
              className="border-t pt-3 text-sm"
              open={suspended ? true : undefined}
            >
              <summary className="cursor-pointer font-medium">
                Lịch sử thao tác ({history.length})
              </summary>
              <ul className="mt-2 divide-y">
                {history.map((entry) => (
                  <li key={entry.id} className="space-y-1 py-2">
                    <p>
                      <span className="font-medium">
                        {entry.action === "suspended"
                          ? "Đình chỉ"
                          : "Gỡ đình chỉ"}
                      </span>{" "}
                      · {entry.actorName ?? "Quản trị viên"} ·{" "}
                      {dateTime.format(new Date(entry.createdAt))}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-muted-foreground">
                      {entry.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      <Dialog
        open={action !== null}
        onOpenChange={(openState) => {
          if (!openState && !mutation.isPending) setAction(null);
        }}
      >
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {action === "suspend"
                  ? "Đình chỉ khóa học"
                  : "Gỡ đình chỉ khóa học"}
              </DialogTitle>
              <DialogDescription>
                {action === "suspend"
                  ? "Khóa học sẽ ngừng mở bán. Học viên đã ghi danh vẫn tiếp tục học."
                  : "Phiên bản này sẽ được mở bán lại."}
              </DialogDescription>
            </DialogHeader>
            <label className="grid gap-2 text-sm font-medium">
              Lý do
              <Textarea
                value={reason}
                maxLength={1000}
                required
                rows={4}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {typeof error === "string"
                  ? error
                  : "Không lưu được thao tác. Vui lòng tải lại và thử lại."}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setAction(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant={action === "suspend" ? "destructive" : "default"}
                disabled={!reason.trim() || mutation.isPending}
              >
                {mutation.isPending ? "Đang lưu…" : "Xác nhận"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
