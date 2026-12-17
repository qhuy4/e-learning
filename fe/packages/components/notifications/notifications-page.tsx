import type { Dispatch, SetStateAction } from "react";
import { useNavigate } from "react-router";
import { CheckCheck, Trash2 } from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { NOTIFICATION_TYPE_LABELS as typeLabels } from "@fe/lib/notifications";
import type { Notification } from "./types";

type ReadFilter = "all" | "unread" | "read";

interface Props {
  variant: "client" | "instructor";
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  readFilter: ReadFilter;
  setReadFilter: (value: ReadFilter) => void;
  keyword: string;
  setKeyword: (keyword: string) => void;
  items: Notification[];
  total: number;
  totalPages: number;
  isLoading: boolean;
  markAllPending: boolean;
  markAll: () => void;
  markOne: (id: string) => void;
  remove: (id: string) => void;
}

export function NotificationsPageView({
  variant, page, setPage, readFilter, setReadFilter, keyword, setKeyword,
  items, total, totalPages, isLoading, markAllPending, markAll, markOne, remove,
}: Props) {
  const isClient = variant === "client";
  const navigate = useNavigate();

  return (
    <div className={isClient ? "max-w-[900px] mx-auto px-6 py-10 space-y-6" : "p-6 max-w-[900px]"}>
      <div className={isClient ? "flex items-center justify-between" : "mb-4 flex items-center justify-between"}>
        <div>
          <h1 className="text-2xl font-bold">{isClient ? "Thông báo của tôi" : "Thông báo"}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total} thông báo
          </p>
        </div>
        {isClient ? (
          <button
            onClick={() => markAll()}
            disabled={markAllPending}
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-full border border-border hover:bg-muted"
          >
            <CheckCheck size={16} /> Đọc tất cả
          </button>
        ) : (
          <Button
            variant="outline"
            onClick={() => markAll()}
            disabled={markAllPending}
          >
            <CheckCheck className="h-4 w-4 mr-1" /> Đọc tất cả
          </Button>
        )}
      </div>

      <div className={isClient ? "flex gap-2 flex-wrap" : "mb-4 flex gap-2 flex-wrap"}>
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
                : isClient ? "bg-background text-foreground border-border hover:bg-muted" : "bg-background border-border hover:bg-muted"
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
          className={isClient ? "ml-auto px-3 py-1.5 text-sm rounded-full border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 w-56" : "ml-auto px-3 py-1.5 text-sm rounded-full border border-border focus:outline-none focus:ring-2 focus:ring-primary/40 w-56"}
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Đang tải...</div>
      ) : items.length === 0 ? (
        <div className={isClient ? "text-center py-20 text-sm text-muted-foreground border border-dashed border-border rounded-2xl" : "text-center py-16 text-sm text-muted-foreground border border-dashed rounded-lg"}>
          Chưa có thông báo nào.
        </div>
      ) : (
        <ul className={isClient ? "space-y-3" : "space-y-2"}>
          {items.map((n) => (
            <li
              key={n.id}
              className={`group border p-4 ${isClient ? "rounded-2xl transition-colors" : "rounded-lg"} ${
                n.isRead
                  ? isClient ? "bg-background border-border" : "bg-background"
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
                      if (!n.isRead) markOne(n.id);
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
                  onClick={() => remove(n.id)}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                  aria-label={isClient ? "Xoá thông báo" : "Xoá"}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className={isClient ? "flex items-center justify-center gap-2 text-sm" : "mt-4 flex items-center justify-center gap-2 text-sm"}>
          {isClient ? (
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-full border border-border hover:bg-muted disabled:opacity-40"
            >
              Trước
            </button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Trước
            </Button>
          )}
          <span>
            {page} / {totalPages}
          </span>
          {isClient ? (
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-full border border-border hover:bg-muted disabled:opacity-40"
            >
              Sau
            </button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Sau
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
