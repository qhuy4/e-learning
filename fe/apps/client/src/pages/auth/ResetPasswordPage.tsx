import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { KeyRound, ShieldAlert } from "lucide-react";
import { authService } from "@/features/auth/services/auth.service";
import { Button } from "@fe/components/ui/button";
import { isStrongPassword, passwordHint } from "@fe/lib/password-rule";
import {
    AuthAlert,
    AuthField,
    AuthScreen,
    AuthSubmit,
} from "./AuthScreen";

export const ResetPasswordPage = () => {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token") ?? "";
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState("");

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;

        if (!token) {
            setError("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
            return;
        }
        if (!isStrongPassword(password)) {
            setError(passwordHint);
            return;
        }
        if (password !== confirmPassword) {
            setError("Mật khẩu nhập lại chưa khớp.");
            return;
        }

        setSubmitting(true);
        setError("");
        authService
            .resetPassword({ token, password, confirmPassword })
            .then(() => setSuccess(true))
            .catch(() =>
                setError(
                    "Không thể đặt lại mật khẩu. Liên kết có thể đã hết hạn hoặc đã được sử dụng.",
                ),
            )
            .finally(() => setSubmitting(false));
    }

    if (!token && !success) {
        return (
            <AuthScreen
                mode="forgot"
                title="Liên kết không hợp lệ"
                description={
                    <>
                        Liên kết đặt lại mật khẩu thiếu mã xác thực hoặc đã hết
                        hạn.
                    </>
                }
            >
                <div className="auth-screen-done">
                    <span className="auth-screen-done-icon">
                        <ShieldAlert size={26} aria-hidden />
                    </span>
                    <p className="auth-screen-done-title">
                        Vui lòng yêu cầu liên kết mới
                    </p>
                    <p className="auth-screen-done-copy">
                        Liên kết chỉ sử dụng được một lần. Bạn hãy gửi lại yêu
                        cầu đặt lại mật khẩu.
                    </p>
                    <div className="auth-screen-done-actions">
                        <Link to="/student/forgot-password">
                            <Button>Gửi lại yêu cầu</Button>
                        </Link>
                        <Link to="/student/login">
                            <Button variant="outline">Đăng nhập</Button>
                        </Link>
                    </div>
                </div>
            </AuthScreen>
        );
    }

    if (success) {
        return (
            <AuthScreen
                mode="forgot"
                title="Đã đổi mật khẩu"
                description={
                    <>
                        Mật khẩu mới của bạn đã được lưu. Hãy đăng nhập lại để
                        tiếp tục học tập.
                    </>
                }
            >
                <div className="auth-screen-done">
                    <span className="auth-screen-done-icon">
                        <KeyRound size={26} aria-hidden />
                    </span>
                    <p className="auth-screen-done-title">
                        Tài khoản đã sẵn sàng
                    </p>
                    <p className="auth-screen-done-copy">
                        Các phiên đăng nhập trước đó đã được đăng xuất để bảo
                        mật tài khoản.
                    </p>
                    <div className="auth-screen-done-actions">
                        <Link to="/student/login">
                            <Button>Đăng nhập ngay</Button>
                        </Link>
                    </div>
                </div>
            </AuthScreen>
        );
    }

    return (
        <AuthScreen
            mode="forgot"
            title="Đặt lại mật khẩu"
            description={
                <>
                    Đặt mật khẩu mới cho tài khoản <strong>PiEMind</strong> của
                    bạn.
                </>
            }
        >
            <form onSubmit={submit} className="grid gap-4">
                <AuthField
                    label="Mật khẩu mới"
                    name="password"
                    password
                    autoComplete="new-password"
                    placeholder="Mật khẩu mới"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <AuthField
                    label="Nhập lại mật khẩu"
                    name="confirmPassword"
                    password
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <p className="auth-screen-note">{passwordHint}</p>
                {error && <AuthAlert>{error}</AuthAlert>}
                <AuthSubmit busy={submitting}>
                    {submitting ? "Đang lưu…" : "Đặt lại mật khẩu"}
                </AuthSubmit>
            </form>
            <p className="auth-screen-switch">
                Không phải yêu cầu của bạn?{" "}
                <Link to="/student/login" className="auth-screen-link">
                    Quay lại đăng nhập
                </Link>
            </p>
        </AuthScreen>
    );
};
