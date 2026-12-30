import { NotificationsBellView } from "@fe/components/notifications/notifications-bell";
import {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationRealtime,
} from "../hooks/use-notifications";

export function NotificationsBell() {
  const { count = 0 } = useUnreadCount().data ?? {};
  const { data } = useNotifications(1, 8);
  const markAll = useMarkAllAsRead();
  const markOne = useMarkAsRead();
  const remove = useDeleteNotification();
  useNotificationRealtime();

  return <NotificationsBellView variant="instructor" count={count} items={data?.data ?? []} markAllPending={markAll.isPending} markAll={markAll.mutate} markOne={markOne.mutate} remove={remove.mutate} />;
}
