import { useEffect } from "react";
import { useNavigate } from "react-router";
import { logout } from "@/shared/lib/axios.ts";

/**
 * Route /logout — nút "Đăng xuất" ở sidebar trỏ vào đây.
 * Trang không hiển thị gì: gọi API đăng xuất, xoá phiên trong store rồi đưa
 * giảng viên về trang đăng nhập.
 */
export default function LogoutPage() {
    const navigate = useNavigate();

    useEffect(() => {
        logout();
        navigate("/login", { replace: true });
    }, [navigate]);

    return null;
}
