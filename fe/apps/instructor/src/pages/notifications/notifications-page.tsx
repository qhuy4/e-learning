import { useState } from "react";
import { NotificationsPageView } from "@fe/components/notifications/notifications-page";
import {
  useNotifications,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationRealtime,
} from "@/features/notifications/hooks/use-notifications";

const PAGE_SIZE = 20;

export const NotificationsPage = () => {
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
    <NotificationsPageView
      variant="instructor"
      page={page}
      setPage={setPage}
      readFilter={readFilter}
      setReadFilter={setReadFilter}
      keyword={keyword}
      setKeyword={setKeyword}
      items={items}
      total={total}
      totalPages={totalPages}
      isLoading={isLoading}
      markAllPending={markAll.isPending}
      markAll={markAll.mutate}
      markOne={markOne.mutate}
      remove={remove.mutate}
    />
  );
};
