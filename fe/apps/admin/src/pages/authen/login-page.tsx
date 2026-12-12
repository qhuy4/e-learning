import { CreditCard, GraduationCap, LayoutDashboard } from "lucide-react";
import { useTheme } from "@fe/components/ui/portal-theme-context";
import { LoginForm } from "@/features/auth/components/login-form";
import {
  PortalAuthScreen,
  type PortalAuthHighlight,
} from "@fe/components/ui/portal-auth-screen";

const highlights: PortalAuthHighlight[] = [
    {
        icon: LayoutDashboard,
        title: "Tổng quan vận hành",
        description: "Khóa học, học viên và doanh thu trong một màn hình.",
    },
    {
        icon: CreditCard,
        title: "Đơn hàng & thanh toán",
        description: "Kiểm tra giao dịch, hoàn tiền và mã giảm giá.",
    },
    {
        icon: GraduationCap,
        title: "Duyệt giảng viên",
        description: "Rà soát hồ sơ, khóa học và nội dung luyện tập.",
    },
];

export default function LoginPage() {
    const { theme, setTheme } = useTheme();

    return (
        <PortalAuthScreen
            portal="admin"
            highlights={highlights}
            theme={{
                current: theme,
                onToggle: () =>
                    setTheme(theme === "dark" ? "light" : "dark"),
            }}
        >
            <LoginForm />
        </PortalAuthScreen>
    );
}
