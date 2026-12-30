import { useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowLeft, ArrowUpRight, BookOpen, ExternalLink, Lock, MessageSquare, Send, Unlock } from "lucide-react";
import { toast } from "sonner";
import { useCoursePreview } from "@/features/courses/hook/use-course-preview";
import { useQuestionDetail, useCreateAnswer, useUpdateQuestionStatus } from "@/features/qa/hook/use-qa";
import { QUESTION_STATUS_LABELS, QUESTION_STATUS_CLASSES, ANSWER_STATUS_LABELS, ANSWER_STATUS_CLASSES } from "@/features/qa/types/qa";
import { Button, buttonVariants } from "@fe/components/ui/button";
import { Badge } from "@fe/components/ui/badge";
import { Textarea } from "@fe/components/ui/textarea";
import { cn } from "@fe/lib/utils";
import { getErrorMessage } from "@/shared/utils/error";

const CONTENT_LIMIT = 3000;
const messageDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function MessageAuthor({ name, createdAt }: { name?: string; createdAt: string | null }) {
  const initial = name?.trim().slice(0, 1).toLocaleUpperCase("vi-VN");

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
        {initial || "?"}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold break-words">{name || "Người dùng"}</p>
        {createdAt && (
          <time dateTime={createdAt} className="block text-xs text-muted-foreground">
            {messageDate.format(new Date(createdAt))}
          </time>
        )}
      </div>
    </div>
  );
}

export default function QuestionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { search } = useLocation();
  const [answer, setAnswer] = useState("");

  const { data: question, isLoading, isError, refetch } = useQuestionDetail(Number(id));
  const createAnswer = useCreateAnswer();
  const updateStatus = useUpdateQuestionStatus();
  const { openPreview, isPreviewing } = useCoursePreview();
  const backLink = (
    <Link to={`/qa${search}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit px-2 text-muted-foreground")}>
      <ArrowLeft className="size-4" /> Danh sách câu hỏi
    </Link>
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
        {backLink}
        <p role="status" className="text-sm text-muted-foreground">Đang tải câu hỏi…</p>
      </div>
    );
  }

  if (isError || !question) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
        {backLink}
        <div className="space-y-3 rounded-xl border bg-card p-4">
          <p role="alert">Không mở được câu hỏi.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Tải lại</Button>
        </div>
      </div>
    );
  }

  const courseId = question.course?.id ?? question.courseId;
  const answers = question.answers ?? [];
  const isOpen = question.status === 1;
  const isClosed = question.status === 2;
  const actionPending = createAnswer.isPending || updateStatus.isPending;

  const handleSubmitAnswer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOpen || !answer.trim() || answer.trim().length > CONTENT_LIMIT || actionPending) return;
    createAnswer.mutate(
      { questionId: Number(id), content: answer.trim() },
      {
        onSuccess: () => {
          setAnswer("");
          toast.success("Đã gửi trả lời.");
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  };

  const handleToggleStatus = () => {
    if ((!isOpen && !isClosed) || actionPending) return;
    const nextStatus = isOpen ? 2 : 1;
    updateStatus.mutate({ id: Number(id), status: nextStatus }, {
      onSuccess: () => toast.success(isOpen ? "Đã khóa trao đổi." : "Đã mở lại trao đổi."),
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-3 px-4 py-4 sm:px-6 sm:py-5">
      {backLink}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,17rem)] lg:grid-rows-[auto_1fr] xl:gap-5">
        <section aria-labelledby="question-heading" className="min-w-0 rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-3 sm:px-5">
            <h2 id="question-heading" className="text-sm font-semibold">Câu hỏi của học viên</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={`${QUESTION_STATUS_CLASSES[question.status] ?? ""} border-0`}>
                {QUESTION_STATUS_LABELS[question.status] ?? "—"}
              </Badge>
              {(isOpen || isClosed) && (
                <Button variant="outline" size="sm" onClick={handleToggleStatus} disabled={actionPending}>
                  {isOpen ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
                  {isOpen ? "Khóa trao đổi" : "Mở lại trao đổi"}
                </Button>
              )}
            </div>
          </div>
          <div className="space-y-3 px-4 py-4 sm:px-5">
            <MessageAuthor name={question.user?.name} createdAt={question.createdAt} />
            <p className="wrap-anywhere whitespace-pre-wrap text-base leading-relaxed">{question.content}</p>
          </div>
        </section>

        <aside aria-labelledby="course-heading" className="min-w-0 space-y-3 rounded-xl border bg-card p-4 lg:col-start-2 lg:row-span-2 xl:p-5">
          <h2 id="course-heading" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <BookOpen aria-hidden="true" className="size-4" /> Khóa học
          </h2>
          <p className="wrap-anywhere text-base leading-snug font-semibold">
            {question.course?.title || (courseId ? `Khóa học #${courseId}` : "Không tìm thấy thông tin khóa học")}
          </p>
          {courseId && (
            <div className="flex flex-wrap gap-2 pt-1 lg:flex-col">
              <Button
                variant="outline"
                disabled={isPreviewing}
                onClick={() => void openPreview(String(courseId))}
                className="h-9 justify-between gap-3"
              >
                {isPreviewing ? "Đang mở…" : "Xem thử khóa học"}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Button>
              <Link to={`/courses/${courseId}`} className={cn(buttonVariants({ variant: "ghost" }), "justify-between gap-3 text-muted-foreground")}>
                Quản lý khóa học <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>

        <section aria-labelledby="discussion-heading" className="min-w-0 rounded-xl border bg-card lg:col-start-1 lg:row-start-2">
          <div className="flex items-center gap-2.5 border-b px-4 py-3.5 sm:px-5">
            <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
            <h2 id="discussion-heading" className="text-sm font-semibold">Trao đổi</h2>
            <Badge variant="secondary">{answers.length}</Badge>
          </div>

          {answers.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">Chưa có trả lời nào.</p>
          ) : (
            <ol className="divide-y">
              {answers.map((reply) => (
                <li key={reply.id} className={cn("space-y-2.5 px-4 py-4 sm:px-5", reply.isAccepted && "bg-green-50/60 dark:bg-green-950/20")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <MessageAuthor name={reply.user?.name} createdAt={reply.createdAt} />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {question.user?.id === reply.userId ? "Hỏi tiếp" : "Trả lời"}
                      </span>
                      {reply.isAccepted && (
                        <Badge variant="outline" className="border-0 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                          Được chấp nhận
                        </Badge>
                      )}
                      <Badge variant="outline" className={`${ANSWER_STATUS_CLASSES[reply.status] ?? ""} border-0`}>
                        {ANSWER_STATUS_LABELS[reply.status] ?? "—"}
                      </Badge>
                    </div>
                  </div>
                  <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed sm:pl-12">{reply.content}</p>
                </li>
              ))}
            </ol>
          )}

          {isOpen ? (
            <form onSubmit={handleSubmitAnswer} className="space-y-2.5 rounded-b-xl border-t bg-muted/25 px-4 py-4 sm:px-5">
              <label htmlFor="course-question-answer" className="block text-sm font-semibold">Trả lời học viên</label>
              <Textarea
                id="course-question-answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Viết câu trả lời…"
                rows={3}
                maxLength={CONTENT_LIMIT}
                disabled={actionPending}
                className="min-h-24 resize-y bg-background"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {answer.length.toLocaleString("vi-VN")} / {CONTENT_LIMIT.toLocaleString("vi-VN")}
                </span>
                <Button size="sm" type="submit" disabled={!answer.trim() || actionPending}>
                  <Send className="size-4" />
                  {createAnswer.isPending ? "Đang gửi…" : "Gửi trả lời"}
                </Button>
              </div>
            </form>
          ) : (
            <p className="rounded-b-xl border-t bg-muted/25 px-4 py-3 text-sm text-muted-foreground sm:px-5">
              {isClosed ? "Mở lại trao đổi để gửi thêm câu trả lời." : "Câu hỏi đang được quản trị viên ẩn."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
