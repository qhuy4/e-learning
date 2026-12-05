import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { instructorService } from "@/features/instructor/services/instructor.service";
import {
    AuthAlert,
    AuthField,
    AuthScreen,
    AuthSubmit,
    authError,
} from "./AuthScreen";

export const InstructorLoginPage = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            const result = await instructorService.login({
                email: email.trim(),
                password,
            });
            if (result.accessToken)
                localStorage.setItem("accessToken", result.accessToken);
            navigate("/instructor/profile");
        } catch (error) {
            const { code, unavailable } = authError(error);
            setError(
                code === "ACCOUNT_BLOCKED"
                    ? "Tài khoản giảng viên đang bị khóa."
                    : unavailable
                      ? "Không kết nối được với hệ thống. Vui lòng thử lại."
                      : "Chưa đăng nhập được. Hãy kiểm tra email, mật khẩu và quyền giảng viên.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <AuthScreen
            title="Đăng nhập giảng viên"
            description="Sử dụng email đã đăng ký hồ sơ giảng viên."
        >
            <form onSubmit={submit} className="grid gap-4">
                <AuthField
                    label="Email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <AuthField
                    label="Mật khẩu"
                    name="password"
                    password
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                {error && <AuthAlert>{error}</AuthAlert>}
                <AuthSubmit busy={busy}>
                    {busy ? "Đang đăng nhập…" : "Đăng nhập"}
                </AuthSubmit>
            </form>
            <div className="mt-5 grid gap-2 text-sm">
                <Link
                    to="/become-instructors"
                    className="font-semibold underline underline-offset-4"
                >
                    Đăng ký trở thành giảng viên
                </Link>
                <Link
                    to="/student/login"
                    className="text-muted-foreground underline underline-offset-4"
                >
                    Đăng nhập học viên
                </Link>
            </div>
        </AuthScreen>
    );
};
