import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { authService } from "@/features/auth/services/auth.service";
import { isStrongPassword, passwordHint } from "@fe/lib/password-rule";
import {
    AuthAlert,
    AuthField,
    AuthScreen,
    AuthSubmit,
    authError,
} from "./AuthScreen";

export const StudentRegisterPage = () => {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [agreed, setAgreed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        if (!name.trim()) {
            setError("Vui lòng nhập họ và tên.");
            return;
        }
        if (!isStrongPassword(password)) {
            setError(passwordHint);
            return;
        }
        if (password !== confirmPassword) {
            setError("Mật khẩu xác nhận chưa khớp.");
            return;
        }
        if (!agreed) return;
        setBusy(true);
        setError("");
        try {
            await authService.register({
                name: name.trim(),
                email: email.trim(),
                password,
                confirmPassword,
            });
            navigate(
                "/student/verify-email?email=" +
                    encodeURIComponent(email.trim()),
            );
        } catch (error) {
            const { code } = authError(error);
            setError(
                code === "EMAIL_ALREADY_EXISTS"
                    ? "Email này đã được đăng ký. Bạn có thể đăng nhập hoặc đặt lại mật khẩu."
                    : "Chưa tạo được tài khoản. Vui lòng kiểm tra thông tin và thử lại.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <AuthScreen
            title="Tạo tài khoản"
            description="Tham gia PiEMind để bắt đầu lộ trình học và phát triển kỹ năng của bạn."
            mode="register"
        >
            <form onSubmit={submit} className="grid gap-4">
                <AuthField
                    label="Họ và tên"
                    name="name"
                    autoComplete="name"
                    placeholder="Nhập họ và tên của bạn"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <AuthField
                    label="Email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="Nhập email của bạn"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <div className="grid gap-1">
                    <AuthField
                        label="Mật khẩu"
                        name="password"
                        password
                        autoComplete="new-password"
                        placeholder="Nhập mật khẩu"
                        minLength={8}
                        required
                        aria-describedby="register-password-hint"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <p
                        id="register-password-hint"
                        className="text-xs leading-relaxed text-muted-foreground"
                    >
                        {passwordHint}
                    </p>
                </div>
                <AuthField
                    label="Xác nhận mật khẩu"
                    name="confirmPassword"
                    password
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <div className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                    <input
                        className="mt-1 size-4 shrink-0 accent-primary"
                        id="auth-terms"
                        type="checkbox"
                        required
                        checked={agreed}
                        onChange={(e) => setAgreed(e.target.checked)}
                    />
                    <div>
                        <label htmlFor="auth-terms">
                            Tôi đã đọc và đồng ý với{" "}
                        </label>
                        <Link
                            to="/terms"
                            target="_blank"
                            rel="noopener"
                            className="font-semibold text-foreground underline"
                        >
                            Điều khoản sử dụng
                        </Link>
                        {" và "}
                        <Link
                            to="/privacy"
                            target="_blank"
                            rel="noopener"
                            className="font-semibold text-foreground underline"
                        >
                            Chính sách bảo mật
                        </Link>
                        .
                    </div>
                </div>
                {error && <AuthAlert>{error}</AuthAlert>}
                <AuthSubmit busy={busy}>
                    {busy ? "Đang tạo tài khoản…" : "Đăng ký"}
                </AuthSubmit>
            </form>
            <p className="auth-screen-switch">
                Đã có tài khoản?{" "}
                <Link to="/student/login" className="auth-screen-link">
                    Đăng nhập
                </Link>
            </p>
        </AuthScreen>
    );
};
