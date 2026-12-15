import { useState } from "react";
import { useNavigate } from "react-router";
import { CheckCheck, Trash2 } from "lucide-react";
import {
  useNotifications,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationRealtime,
} from "@/features/notifications/hooks/use-notifications";
import { typeLabels } from "@/features/notifications/types/notification";

const PAGE_SIZE = 20;

export const NotificationsPage = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [keyword, setKeyword] = useState("");

  useNotificationRealtime();
  const { data, isLoading } = useNotifications(
    page,
    PAGE_SIZE,
    undefined,
    readFilter === "unread" ? false : readFilter === "read" ? true : undefined,
    keyword || undefined,
  );
  const markAll = useMarkAllAsRead();
  const markOne = useMarkAsRead();
  const remove = useDeleteNotification();

  const items = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="max-w-[900px] mx-auto px-6 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Thông báo của tôi</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total} thông báo
          </p>
        </div>
        <button
          onClick={() => markAll.mutate()}
          disabled={markAll.isPending}
          className="flex items-center gap-2 text-sm px-4 py-2 rounded-full border border-border hover:bg-muted"
        >
          <CheckCheck size={16} /> Đọc tất cả
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(["all", "unread", "read"] as const).map((v) => (
          <button
            key={v}
            onClick={() => {
              setReadFilter(v);
              setPage(1);
            }}
            className={`px-3 py-1.5 text-sm rounded-full border ${
              readFilter === v
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-foreground border-border hover:bg-muted"
            }`}
          >
            {v === "all" ? "Tất cả" : v === "unread" ? "Chưa đọc" : "Đã đọc"}
          </button>
        ))}
        <input
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
          placeholder="Tìm kiếm..."
          className="ml-auto px-3 py-1.5 text-sm rounded-full border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 w-56"
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Đang tải...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 text-sm text-muted-foreground border border-dashed border-border rounded-2xl">
          Chưa có thông báo nào.
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li
              key={n.id}
              className={`group border rounded-2xl p-4 transition-colors ${
                n.isRead
                  ? "bg-background border-border"
                  : "bg-primary/[0.03] border-primary/20"
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-blue-500" />
                    )}
                    <span className="text-xs text-muted-foreground">
                      {typeLabels[n.type] ?? n.type}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      · {new Date(n.createdAt).toLocaleString("vi-VN")}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      if (!n.isRead) markOne.mutate(n.id);
                      if (n.actionUrl) navigate(n.actionUrl);
                    }}
                    className="text-left"
                  >
                    <div className="font-semibold">{n.title ?? "—"}</div>
                    {n.body && (
                      <div className="text-sm text-muted-foreground mt-1">
                        {n.body}
                      </div>
                    )}
                  </button>
                </div>
                <button
                  onClick={() => remove.mutate(n.id)}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                  aria-label="Xoá thông báo"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-full border border-border hover:bg-muted disabled:opacity-40"
          >
            Trước
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-full border border-border hover:bg-muted disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      )}
    </div>
  );
};
