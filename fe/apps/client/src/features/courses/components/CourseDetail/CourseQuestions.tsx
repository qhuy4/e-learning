import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, ChevronLeft, ChevronRight, LockKeyhole, MessageCircle, Plus, Send } from "lucide-react";
import { Link } from "react-router";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { Button, buttonVariants } from "@fe/components/ui/button";
import { Textarea } from "@fe/components/ui/textarea";
import { api } from "@/shared/lib/axios";

interface Post {
  id: number;
  content: string;
  status: number;
  createdAt: string | null;
  userId?: string | number;
  user?: { id: number; name: string };
  isInstructor?: boolean;
  isAccepted?: boolean;
  acceptedAt?: string | null;
}

interface Question extends Post {
  answerCount: number;
}

interface ThreadResponse extends Question {
  courseId?: number | string;
  course?: { id?: number | string };
  answers?: Post[] | null;
}

const CONTENT_LIMIT = 3000;
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });

function PostAuthor({ post, isAsker }: { post: Post; isAsker?: boolean }) {
  const name = post.user?.name || "Thành viên";
  const timestamp = post.createdAt ? Date.parse(post.createdAt) : NaN;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-foreground">
        {name.trim().charAt(0).toLocaleUpperCase("vi-VN")}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          {post.isInstructor && (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-foreground">Giảng viên</span>
          )}
          {isAsker && !post.isInstructor && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">Người hỏi</span>
          )}
        </div>
        {Number.isFinite(timestamp) && (
          <time dateTime={post.createdAt ?? undefined} className="text-xs text-muted-foreground">
            {dateFormat.format(timestamp)}
          </time>
        )}
      </div>
    </div>
  );
}

function FollowUpForm({ questionId, onRefresh }: { questionId: number; onRefresh: () => void }) {
  const [draft, setDraft] = useState("");
  const send = useMutation({
    mutationFn: (content: string) => api.post(`/course-questions/${questionId}/follow-ups`, { content }),
    onSuccess: () => {
      setDraft("");
      onRefresh();
      toast.success("Đã gửi câu hỏi tiếp.");
    },
    onError: (error) => {
      if (isAxiosError(error) && [403, 404, 409].includes(error.response?.status ?? 0)) {
        onRefresh();
        toast.error("Cuộc trao đổi hiện không nhận câu hỏi tiếp.");
        return;
      }
      toast.error("Chưa gửi được câu hỏi. Bạn có thể thử lại.");
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (content && content.length <= CONTENT_LIMIT && !send.isPending) send.mutate(content);
  };

  return (
    <form className="grid gap-3 rounded-lg border bg-card p-4" onSubmit={submit}>
      <label htmlFor="course-question-follow-up" className="font-semibold text-foreground">Hỏi tiếp</label>
      <Textarea
        id="course-question-follow-up"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        disabled={send.isPending}
        maxLength={CONTENT_LIMIT}
        rows={3}
        placeholder="Bạn muốn giảng viên làm rõ điều gì?"
        className="min-h-20 resize-y"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-muted-foreground">{draft.length.toLocaleString("vi-VN")} / 3.000</span>
        <Button type="submit" size="sm" disabled={!draft.trim() || send.isPending}>
          <Send className="size-4" /> {send.isPending ? "Đang gửi…" : "Gửi câu hỏi tiếp"}
        </Button>
      </div>
    </form>
  );
}

interface CourseQuestionsProps {
  courseId: number;
  courseSlug: string;
  viewerId?: string | number;
  questionId: number | null;
  onSelectQuestion: (id: number | null) => void;
}

export function CourseQuestions({ courseId, courseSlug, viewerId, questionId, onSelectQuestion }: CourseQuestionsProps) {
  const [page, setPage] = useState(1);
  const [isComposing, setIsComposing] = useState(false);
  const [content, setContent] = useState("");
  const queryClient = useQueryClient();
  const queryKey = ["course-questions", viewerId ?? "guest", courseId];
  const loginUrl = `/student/login?redirect=${encodeURIComponent(`/courses/${courseSlug}?tab=qa`)}`;
  const list = useQuery({
    queryKey: [...queryKey, "list", page],
    queryFn: async () => {
      const { data } = await api.get<{ data: Question[]; meta: { total: number; totalPages: number } }>(
        `/courses/${courseId}/questions`,
        { params: { page, limit: 8 } },
      );
      return data;
    },
    enabled: questionId === null,
  });
  const thread = useQuery({
    queryKey: [...queryKey, "thread", questionId],
    queryFn: async () => {
      try {
        const { data } = await api.get<{ data: ThreadResponse }>(`/course-questions/${questionId}`);
        const question = data.data;
        if (!question || Number(question.courseId ?? question.course?.id) !== courseId ||
            ![1, 2].includes(question.status)) return null;

        const answers = (question.answers ?? []).filter((answer) => answer.status === 1);
        return { ...question, answers };
      } catch (error) {
        if (isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0)) return null;
        throw error;
      }
    },
    enabled: questionId !== null,
    retry: false,
  });
  const createQuestion = useMutation({
    mutationFn: async (message: string) => {
      const { data } = await api.post<{ data: { id: number } }>(`/courses/${courseId}/questions`, { content: message });
      return data.data;
    },
    onSuccess: (question) => {
      setContent("");
      setIsComposing(false);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey });
      onSelectQuestion(question.id);
      toast.success("Đã gửi câu hỏi.");
    },
    onError: () => toast.error("Chưa gửi được câu hỏi. Bạn có thể thử lại."),
  });

  const acceptAnswer = useMutation({
    mutationFn: async ({ qid, aid, accepted }: { qid: number; aid: number; accepted: boolean }) => {
      const { data } = await api.patch<{ data: { accepted: boolean } }>(
        `/course-questions/${qid}/answers/${aid}/accept`,
        { accepted },
      );
      return data.data;
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey });
      toast.success(result.accepted ? "Đã chấp nhận câu trả lời." : "Đã bỏ chấp nhận.");
    },
    onError: () => toast.error("Không thực hiện được thao tác. Bạn có thể thử lại."),
  });

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = content.trim();
    if (viewerId !== undefined && message && message.length <= CONTENT_LIMIT && !createQuestion.isPending) {
      createQuestion.mutate(message);
    }
  }

  const questions = list.data?.data ?? [];
  const totalPages = Math.max(1, list.data?.meta.totalPages ?? 1);
  const askerId = thread.data?.userId ?? thread.data?.user?.id;
  const isAsker = viewerId != null && askerId != null && String(viewerId) === String(askerId);
  const canFollowUp = thread.data?.status === 1 && isAsker;

  return (
    <section aria-labelledby="course-questions-heading" className="space-y-4">
      {questionId === null && (
        <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
          <div>
            <h2 id="course-questions-heading" className="text-xl font-bold tracking-tight text-foreground">
              Hỏi giảng viên về khóa học
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Trao đổi với giảng viên trước khi ghi danh.
            </p>
          </div>
            {viewerId !== undefined ? (
              <Button type="button" className="h-9 gap-2 px-3.5 font-semibold" onClick={() => setIsComposing(true)}>
                <Plus className="size-4" /> Đặt câu hỏi
              </Button>
            ) : (
              <Link to={loginUrl} className={buttonVariants({ className: "h-9 px-3.5 font-semibold" })}>
                Đăng nhập để đặt câu hỏi
              </Link>
            )}
        </header>
      )}

      {questionId !== null ? (
        <div className="space-y-4">
          <h2 id="course-questions-heading" className="sr-only">Chi tiết hỏi đáp</h2>
          <Button type="button" size="sm" variant="ghost" className="-ml-2 gap-2" onClick={() => onSelectQuestion(null)}>
            <ArrowLeft className="size-4" /> Về danh sách câu hỏi
          </Button>
          {thread.isPending && <p role="status" className="py-2 text-muted-foreground">Đang tải câu hỏi…</p>}
          {thread.isError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-4">
              <p>Chưa tải được câu hỏi.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void thread.refetch()}>Thử lại</Button>
            </div>
          )}
          {thread.isSuccess && thread.data === null && <p className="rounded-lg border bg-card p-4">Câu hỏi hiện không hiển thị trong khóa học này.</p>}
          {thread.data && (
            <>
              <article className="space-y-3 rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <PostAuthor post={thread.data} />
                  {thread.data.status === 2 && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <LockKeyhole className="size-3.5" /> Đã khóa trao đổi
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">{thread.data.content}</p>
              </article>
              <h3 className="font-semibold text-foreground">Trao đổi ({thread.data.answers.length})</h3>
              {thread.data.answers.length ? (
                <div className="divide-y rounded-lg border bg-card">
                  {thread.data.answers.map((answer) => {
                    const accepted = Boolean(answer.isAccepted);
                    return (
                      <article
                        key={answer.id}
                        className={`space-y-2.5 p-4 ${accepted ? "bg-green-50/60 dark:bg-green-950/20" : ""}`}
                      >
                        <PostAuthor post={answer} isAsker={askerId != null && String(answer.userId ?? answer.user?.id) === String(askerId)} />
                        <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">{answer.content}</p>
                        {accepted && (
                          <div className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            <BadgeCheck className="size-3.5" /> Câu trả lời được chấp nhận
                          </div>
                        )}
                        {isAsker && (
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant={accepted ? "ghost" : "outline"}
                              className="gap-1.5"
                              disabled={acceptAnswer.isPending}
                              onClick={() => acceptAnswer.mutate({ qid: thread.data!.id, aid: answer.id, accepted: !accepted })}
                            >
                              <BadgeCheck className="size-4" /> {accepted ? "Bỏ chấp nhận" : "Chấp nhận câu trả lời"}
                            </Button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : <p className="text-muted-foreground">Câu hỏi đang chờ phản hồi.</p>}
              {canFollowUp && (
                <FollowUpForm
                  key={thread.data.id}
                  questionId={thread.data.id}
                  onRefresh={() => void queryClient.invalidateQueries({ queryKey })}
                />
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {isComposing && (
            <form onSubmit={submitQuestion} className="grid gap-3 rounded-lg border bg-card p-4">
              <label htmlFor="course-question-content" className="font-semibold text-foreground">Câu hỏi của bạn</label>
              <Textarea
                id="course-question-content"
                autoFocus
                rows={4}
                maxLength={CONTENT_LIMIT}
                value={content}
                placeholder="Bạn muốn hỏi gì về khóa học này?"
                onChange={(event) => setContent(event.target.value)}
                disabled={createQuestion.isPending}
                className="min-h-28 resize-y"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-auto text-xs tabular-nums text-muted-foreground">{content.length.toLocaleString("vi-VN")} / 3.000</span>
                <Button type="button" variant="ghost" onClick={() => setIsComposing(false)} disabled={createQuestion.isPending}>Hủy</Button>
                <Button type="submit" className="gap-2" disabled={!content.trim() || createQuestion.isPending}>
                  <Send className="size-4" /> {createQuestion.isPending ? "Đang gửi…" : "Gửi câu hỏi"}
                </Button>
              </div>
            </form>
          )}
          {list.isPending && <p role="status" className="p-4 text-muted-foreground">Đang tải danh sách câu hỏi…</p>}
          {list.isError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <p>Chưa tải được danh sách câu hỏi.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void list.refetch()}>Thử lại</Button>
            </div>
          )}
          {list.isSuccess && questions.length === 0 && (
            <div className="rounded-lg border border-dashed bg-card px-4 py-6 text-center">
              <p className="font-semibold text-foreground">{page === 1 ? "Chưa có câu hỏi nào" : "Trang này đã hết câu hỏi"}</p>
              {page === 1 && <p className="mt-1 text-muted-foreground">Bạn có thể bắt đầu bằng một câu hỏi cho giảng viên.</p>}
            </div>
          )}
          {questions.length > 0 && (
            <ul aria-label="Câu hỏi về khóa học" className="divide-y overflow-hidden rounded-lg border bg-card">
              {questions.map((question) => (
                <li key={question.id}>
                  <button type="button" onClick={() => onSelectQuestion(question.id)}
                    className="group flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="line-clamp-2 whitespace-pre-wrap break-words font-semibold leading-snug text-foreground">{question.content}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <PostAuthor post={question} />
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MessageCircle className="size-3.5" /> {question.answerCount} phản hồi
                          {question.status === 2 && <span className="ml-1">Đã khóa</span>}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {(page > 1 || totalPages > 1) && (
            <nav aria-label="Phân trang câu hỏi" className="flex items-center justify-between gap-2">
              <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="size-4" /> Trước
              </Button>
              <span aria-live="polite" className="text-xs text-muted-foreground">Trang {page} / {Math.max(page, totalPages)}</span>
              <Button type="button" size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Sau <ChevronRight className="size-4" />
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
