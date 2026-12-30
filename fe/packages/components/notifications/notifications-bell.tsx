import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router";
import { Bell, CheckCheck, ExternalLink, Trash2 } from "lucide-react";
import { NOTIFICATION_TYPE_LABELS as typeLabels } from "@fe/lib/notifications";
import type { Notification } from "./types";

interface Props {
  variant: "client" | "instructor" | "admin";
  items: Notification[];
  count: number;
  markAllPending: boolean;
  markAll: () => void;
  markOne: (id: string) => void;
  remove: (id: string) => void;
}

export function NotificationsBellView({ variant, items, count, markAllPending, markAll, markOne, remove }: Props) {
  const isClient = variant === "client";
  const isAdmin = variant === "admin";
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={isClient ? "relative p-2 text-muted-foreground hover:text-foreground transition-colors" : "relative h-9 w-9 rounded-full text-muted-foreground hover:text-foreground flex items-center justify-center"}
        aria-label="Thông báo"
      >
        {isClient ? <Bell size={20} /> : <Bell className="h-4.5 w-4.5" />}
        {count > 0 && (
          <span className={isClient ? "absolute -top-0.5 -right-0.5 min-w-4.5 h-4.5 px-1 bg-[#F38181] text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none" : "absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 border-2 border-background text-white text-[10px] font-bold flex items-center justify-center leading-none"}>
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[360px] bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="font-semibold text-sm">{isAdmin ? "Thông báo của bạn" : "Thông báo"}</span>
            <button
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              onClick={() => markAll()}
              disabled={markAllPending || count === 0}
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
                  className={`group flex gap-3 px-4 py-3 border-b border-border last:border-b-0 hover:bg-muted/50 ${
                    n.isRead ? "" : "bg-primary/[0.03]"
                  }`}
                >
                  <button
                    onClick={() => {
                      if (!n.isRead) markOne(n.id);
                      setOpen(false);
                      if (n.actionUrl) navigate(n.actionUrl);
                      else if (isAdmin) navigate("/notifications/" + n.id);
                    }}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                      )}
                      <span className="text-xs text-muted-foreground">
                        {typeLabels[n.type] ?? n.type}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-foreground line-clamp-1 mt-0.5">
                      {n.title ?? "—"}
                    </div>
                    {n.body && (
                      <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {n.body}
                      </div>
                    )}
                    <div className="text-[10px] text-muted-foreground mt-1">
                      {new Date(n.createdAt).toLocaleString("vi-VN")}
                    </div>
                  </button>
                  {isAdmin ? (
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
                        onClick={() => remove(n.id)}
                        className="self-start p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                        aria-label="Xoá"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => remove(n.id)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive self-start p-1"
                      aria-label="Xoá"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {isClient ? (
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="block text-center py-2.5 text-sm text-primary hover:bg-muted"
            >
              Xem tất cả
            </Link>
          ) : (
            <button
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
              className="block w-full text-center py-2.5 text-sm text-primary hover:bg-muted"
            >
              Xem tất cả
            </button>
          )}
        </div>
      )}
    </div>
  );
}
