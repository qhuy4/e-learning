import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { MailCheck, ShieldCheck } from "lucide-react";
import { authService } from "@/features/auth/services/auth.service";
import { Button } from "@fe/components/ui/button";
import {
    AuthAlert,
    AuthField,
    AuthScreen,
    AuthSubmit,
} from "./AuthScreen";

export const ForgotPasswordPage = () => {
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [resent, setResent] = useState(false);
    const [error, setError] = useState("");

    async function send(emailAddress: string) {
        setSubmitting(true);
        setError("");
        try {
            await authService.forgotPassword(emailAddress);
            setSent(true);
        } catch {
            setError(
                "Hệ thống tạm thời không gửi được email. Vui lòng thử lại sau ít phút.",
            );
        } finally {
            setSubmitting(false);
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;
        void send(email.trim());
    }

    function resend() {
        if (submitting) return;
        setResent(true);
        void send(email.trim());
    }

    return (
        <AuthScreen
            mode="forgot"
            title={sent ? "Đã gửi yêu cầu đặt lại" : "Quên mật khẩu"}
            description={
                sent ? (
                    <>
                        Liên kết đặt lại mật khẩu đang trên đường tới{" "}
                        <strong>{email}</strong>.
                    </>
                ) : (
                    <>
                        Nhập email bạn đã dùng để đăng ký{" "}
                        <strong>PiEMind</strong>.
                    </>
                )
            }
        >
            {sent ? (
                <div className="auth-screen-done">
                    <span className="auth-screen-done-icon">
                        <MailCheck size={26} aria-hidden />
                    </span>
                    <p className="auth-screen-done-title">
                        Vui lòng kiểm tra hộp thư của bạn
                    </p>
                    <p className="auth-screen-done-copy">
                        Nếu <strong>{email}</strong> là email đã đăng ký, chúng
                        tôi vừa gửi liên kết đặt lại mật khẩu. Liên kết chỉ sử
                        dụng được một lần.
                    </p>
                    <div className="auth-screen-done-actions">
                        <Button
                            variant="outline"
                            disabled={submitting}
                            onClick={resend}
                        >
                            {submitting ? "Đang gửi…" : "Gửi lại liên kết"}
                        </Button>
                        <Link to="/student/login">
                            <Button>Đăng nhập</Button>
                        </Link>
                    </div>
                    {resent && !submitting && !error && (
                        <p className="auth-screen-note">
                            Đã gửi lại yêu cầu. Bạn hãy kiểm tra lại hộp thư.
                        </p>
                    )}
                    <p className="auth-screen-note">
                        Không thấy thư trong hộp thư đến? Vui lòng kiểm tra thư
                        rác hoặc liên hệ bộ phận hỗ trợ.
                    </p>
                    {error && <AuthAlert>{error}</AuthAlert>}
                </div>
            ) : (
                <form onSubmit={submit} className="grid gap-4">
                    <AuthField
                        label="Email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="Email của bạn"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    {error && <AuthAlert>{error}</AuthAlert>}
                    <AuthSubmit busy={submitting}>
                        {submitting
                            ? "Đang gửi liên kết…"
                            : "Gửi liên kết đặt lại mật khẩu"}
                    </AuthSubmit>
                    <p className="auth-screen-note">
                        Vì lý do bảo mật, chúng tôi không cho biết email này đã
                        có tài khoản hay chưa.
                    </p>
                </form>
            )}
            <p className="auth-screen-switch">
                <ShieldCheck className="me-1 inline-block size-4 align-[-3px]" aria-hidden />
                Nhớ mật khẩu?{" "}
                <Link to="/student/login" className="auth-screen-link">
                    Đăng nhập
                </Link>
            </p>
        </AuthScreen>
    );
};
