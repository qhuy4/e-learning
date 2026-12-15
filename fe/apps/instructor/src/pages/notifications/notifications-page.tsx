import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@fe/components/ui/button";
import {
  useNotifications,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationRealtime,
} from "@/features/notifications/hooks/use-notifications";
import { typeLabels } from "@/features/notifications/types/notification";
import { CheckCheck, Trash2 } from "lucide-react";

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
    <div className="p-6 max-w-[900px]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Thông báo</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total} thông báo
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => markAll.mutate()}
          disabled={markAll.isPending}
        >
          <CheckCheck className="h-4 w-4 mr-1" /> Đọc tất cả
        </Button>
      </div>

      <div className="mb-4 flex gap-2 flex-wrap">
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
                : "bg-background border-border hover:bg-muted"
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
          className="ml-auto px-3 py-1.5 text-sm rounded-full border border-border focus:outline-none focus:ring-2 focus:ring-primary/40 w-56"
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Đang tải...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-sm text-muted-foreground border border-dashed rounded-lg">
          Chưa có thông báo nào.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li
              key={n.id}
              className={`group border rounded-lg p-4 ${
                n.isRead
                  ? "bg-background"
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
                  aria-label="Xoá"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </Button>
          <span>
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </Button>
        </div>
      )}
    </div>
  );
};
