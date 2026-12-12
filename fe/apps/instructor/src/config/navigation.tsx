import {
  Award,
  Banknote,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageCircleQuestion,
  MessagesSquare,
  Sparkles,
  Trophy,
  UserCircle,
  Users,
} from "lucide-react";
import type { SidebarNavGroup } from "@fe/components/ui/grouped-sidebar";
import type { NavItem } from "@/shared/types/navigation";

/**
 * Mục menu có thêm cờ `hidden`: tạm ẩn khỏi giao diện nhưng vẫn giữ nguyên
 * route, trang và code để bật lại ngay khi nhóm chốt được yêu cầu.
 * "Thành tựu" đang ẩn cho đồng nhất với trang quản trị.
 */
type MenuEntry = NavItem & { hidden?: boolean };
type MenuGroup = Omit<SidebarNavGroup, "items"> & { items: MenuEntry[] };

const menuGroups: MenuGroup[] = [
  { items: [{ title: "Tổng quan", url: "/", icon: LayoutDashboard }] },
  {
    label: "Khóa học",
    items: [
      { title: "Khóa học của tôi", url: "/courses", icon: BookOpen },
      { title: "Học viên ghi danh", url: "/students", icon: Users },
      { title: "Câu hỏi khóa học", url: "/qa", icon: MessageCircleQuestion },
      {
        title: "Thảo luận bài học",
        url: "/lesson-comments",
        icon: MessagesSquare,
      },
      {
        title: "Thành tựu",
        url: "/achievements",
        icon: Trophy,
        hidden: true,
      },
    ],
  },
  {
    label: "Đặt lịch 1:1",
    items: [
      { title: "Danh sách lịch hẹn", url: "/bookings", icon: CalendarClock },
      { title: "Lịch tuần", url: "/schedule", icon: CalendarDays },
      { title: "Khung giờ nhận lịch", url: "/availability", icon: Clock },
      { title: "Học phí 1:1", url: "/session-pricing", icon: Banknote },
    ],
  },
  {
    label: "Nội dung",
    items: [{ title: "Bài viết", url: "/blog", icon: FileText }],
  },
  {
    label: "Tài chính",
    items: [
      { title: "Doanh thu", url: "/revenue", icon: DollarSign },
      { title: "Thanh toán", url: "/payments", icon: CreditCard },
    ],
  },
  {
    label: "Hồ sơ giảng viên",
    items: [
      { title: "Thông tin cá nhân", url: "/profile", icon: UserCircle },
      {
        title: "Thông tin giảng dạy",
        url: "/teaching-profile",
        icon: ClipboardList,
      },
      { title: "Chứng chỉ giảng viên", url: "/certificates", icon: Award },
      {
        title: "Kết quả đánh giá năng lực",
        url: "/skill-profile",
        icon: Sparkles,
      },
    ],
  },
];

const menuSecondary: MenuEntry[] = [
  { title: "Đăng xuất", url: "/logout", icon: LogOut },
];

const visibleEntries = (items: MenuEntry[]) =>
  items.filter((item) => !item.hidden);

export const navigation: { main: SidebarNavGroup[]; secondary: NavItem[] } = {
  main: menuGroups.map((group) => ({
    ...group,
    items: visibleEntries(group.items),
  })),
  secondary: visibleEntries(menuSecondary),
};
