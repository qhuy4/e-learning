import { NotificationsBellView } from "@fe/components/notifications/notifications-bell";
import {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationRealtime,
} from "@/features/notifications/hooks/use-notifications";

export function NotificationsBell() {
  const { count = 0 } = useUnreadCount("mine").data ?? {};
  const { data } = useNotifications(1, 8, undefined, undefined, undefined, "mine");
  const markAll = useMarkAllAsRead("mine");
  const markOne = useMarkAsRead("mine");
  const remove = useDeleteNotification("mine");
  useNotificationRealtime();

  return <NotificationsBellView variant="admin" count={count} items={data?.data ?? []} markAllPending={markAll.isPending} markAll={markAll.mutate} markOne={markOne.mutate} remove={remove.mutate} />;
}
