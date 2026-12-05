import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DollarSign,
  FileCheck,
  FileText,
  Flag,
  FolderTree,
  GraduationCap,
  HandCoins,
  Headphones,
  LayoutDashboard,
  LayoutList,
  LogOut,
  MessageCircle,
  ShoppingCart,
  Star,
  Tag,
  Trophy,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
import type { SidebarNavGroup } from "@fe/components/ui/grouped-sidebar";
import type { NavItem } from "@/shared/types/navigation";

export const navigation: { main: SidebarNavGroup[]; secondary: NavItem[] } = {
  main: [
    { items: [{ title: "Tổng quan", url: "/", icon: LayoutDashboard }] },
    {
      label: "Khóa học",
      items: [
        { title: "Danh sách khóa học", url: "/courses", icon: BookOpen },
        { title: "Danh mục khóa học", url: "/categories", icon: FolderTree },
        { title: "Ghi danh", url: "/enrollments", icon: ClipboardList },
        { title: "Hỏi đáp khóa học", url: "/questions", icon: MessageCircle },
        { title: "Đánh giá khóa học", url: "/reviews", icon: Star },
        { title: "Báo cáo đánh giá", url: "/review-reports", icon: Flag },
        { title: "Thành tựu", url: "/achievements", icon: Trophy },
        { title: "Luyện nghe chính tả", url: "/dictations", icon: Headphones },
      ],
    },
    {
      items: [{ title: "Đặt lịch 1:1", url: "/bookings", icon: CalendarDays }],
    },
    {
      label: "Tài khoản và giảng viên",
      items: [
        { title: "Tất cả tài khoản", url: "/users", icon: Users },
        { title: "Học viên", url: "/students", icon: UserRound },
        { title: "Giảng viên", url: "/instructors", icon: GraduationCap },
        {
          title: "Duyệt hồ sơ giảng viên",
          url: "/instructors/applications",
          icon: UserCheck,
        },
        {
          title: "Chứng chỉ giảng viên",
          url: "/instructor-certificates",
          icon: FileCheck,
        },
      ],
    },
    {
      label: "Đề thi",
      items: [
        { title: "Danh sách đề thi", url: "/exams", icon: ClipboardCheck },
        { title: "Loại đề thi", url: "/exam-types", icon: FileText },
        { title: "Định dạng đề thi", url: "/exam-formats", icon: LayoutList },
      ],
    },
    {
      label: "Nội dung",
      items: [{ title: "Bài viết", url: "/blog", icon: FileText }],
    },
    {
      label: "Tài chính",
      items: [
        { title: "Đơn hàng", url: "/orders", icon: ShoppingCart },
        { title: "Thanh toán", url: "/payments", icon: CreditCard },
        { title: "Doanh thu", url: "/earnings", icon: DollarSign },
        { title: "Mã giảm giá", url: "/coupons", icon: Tag },
        { title: "Duyệt rút tiền", url: "/payout-requests", icon: HandCoins },
      ],
    },
  ],
  secondary: [
    { title: "Thông báo", url: "/notifications", icon: Bell },
    { title: "Đăng xuất", url: "/logout", icon: LogOut },
  ],
};
