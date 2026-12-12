import type { ComponentProps } from "react";
import { BookOpenText, Video, Wallet } from "lucide-react";
import { useTheme } from "@fe/components/ui/portal-theme-context";
import {
    PortalAuthScreen,
    type PortalAuthHighlight,
} from "@fe/components/ui/portal-auth-screen";

const highlights: PortalAuthHighlight[] = [
    {
        icon: BookOpenText,
        title: "Khóa học của bạn",
        description: "Soạn bài, giao luyện tập và theo dõi tiến độ học viên.",
    },
    {
        icon: Video,
        title: "Buổi học 1:1",
        description: "Xem lịch đặt lịch và vào lớp đúng thời điểm hẹn.",
    },
    {
        icon: Wallet,
        title: "Doanh thu",
        description: "Theo dõi thu nhập và gửi yêu cầu rút tiền.",
    },
];

type InstructorAuthScreenProps = Omit<
    ComponentProps<typeof PortalAuthScreen>,
    "portal" | "highlights" | "theme"
>;

/** Màn hình auth dùng chung cho cổng giảng viên (đăng nhập, quên/đặt lại mật khẩu). */
export function InstructorAuthScreen(props: InstructorAuthScreenProps) {
    const { theme, setTheme } = useTheme();

    return (
        <PortalAuthScreen
            portal="instructor"
            highlights={highlights}
            theme={{
                current: theme,
                onToggle: () => setTheme(theme === "dark" ? "light" : "dark"),
            }}
            {...props}
        />
    );
}
