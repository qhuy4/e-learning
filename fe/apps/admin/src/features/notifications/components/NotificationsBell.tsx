import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Bell, CheckCheck, ExternalLink, Trash2 } from "lucide-react";
import {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationRealtime,
} from "@/features/notifications/hooks/use-notifications";
import { NOTIFICATION_TYPE_LABELS } from "@fe/lib/notifications";

/**
 * Chuông thông báo của admin.
 * Mặc định chỉ hiện thông báo CỦA chính admin đang đăng nhập (scope "mine"),
 * giống hành vi của app học viên / giảng viên.
 * Trang quản lý đầy đủ (kể cả scope "Toàn hệ thống") vẫn ở /notifications.
 */
export const NotificationsBell = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { count = 0 } = useUnreadCount("mine").data ?? {};
  const { data } = useNotifications(1, 8, undefined, undefined, undefined, "mine");
  const markAll = useMarkAllAsRead("mine");
  const markOne = useMarkAsRead("mine");
  const remove = useDeleteNotification("mine");
  useNotificationRealtime();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const items = data?.data ?? [];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
        aria-label="Thông báo"
      >
        <Bell className="h-4.5 w-4.5" />
        {count > 0 && (
          <span className="absolute top-1 right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[360px] overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-semibold">Thông báo của bạn</span>
            <button
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
              onClick={() => markAll.mutate()}
              disabled={markAll.isPending || count === 0}
            >
              <CheckCheck size={14} /> Đọc tất cả
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                Chưa có thông báo nào.
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`group flex gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-muted/50 ${
                    n.isRead ? "" : "bg-primary/[0.03]"
                  }`}
                >
                  <button
                    onClick={() => {
                      if (!n.isRead) markOne.mutate(n.id);
                      setOpen(false);
                      // actionUrl là route trong admin app; nếu không có thì mở trang chi tiết
                      navigate(n.actionUrl ?? `/notifications/${n.id}`);
                    }}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                      )}
                      <span className="text-xs text-muted-foreground">
                        {NOTIFICATION_TYPE_LABELS[n.type] ?? n.type}
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-sm font-medium text-foreground">
                      {n.title ?? "—"}
                    </div>
                    {n.body && (
                      <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {n.body}
                      </div>
                    )}
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      {new Date(n.createdAt).toLocaleString("vi-VN")}
                    </div>
                  </button>

                  <div className="flex flex-col gap-1 self-start">
                    <button
                      onClick={() => {
                        setOpen(false);
                        navigate(`/notifications/${n.id}`);
                      }}
                      className="p-1 text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100"
                      aria-label="Xem chi tiết"
                    >
                      <ExternalLink size={14} />
                    </button>
                    <button
                      onClick={() => remove.mutate(n.id)}
                      className="self-start p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                      aria-label="Xoá"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <button
            onClick={() => {
              setOpen(false);
              navigate("/notifications");
            }}
            className="block w-full py-2.5 text-center text-sm text-primary hover:bg-muted"
          >
            Xem tất cả
          </button>
        </div>
      )}
    </div>
  );
};
