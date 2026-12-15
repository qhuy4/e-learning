import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { MailCheck } from "lucide-react";
import { authService } from "@/features/auth/service/authService.ts";
import { recoveryErrorMessage } from "@fe/lib/auth-error";
import { Button } from "@fe/components/ui/button";
import {
    PortalAuthAlert,
    PortalAuthDone,
    PortalAuthField,
    PortalAuthHint,
    PortalAuthSubmit,
} from "@fe/components/ui/portal-auth-screen";
import { InstructorAuthScreen } from "./instructor-auth-screen.tsx";

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    async function send(emailAddress: string) {
        setSubmitting(true);
        setError("");
        try {
            await authService.forgotPassword(emailAddress);
            setSent(true);
        } catch (err) {
            setError(recoveryErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;
        void send(email.trim());
    }

    return (
        <InstructorAuthScreen
            panelTitle={sent ? "Đã gửi yêu cầu đặt lại" : "Quên mật khẩu"}
            panelDescription={
                sent ? (
                    <>
                        Liên kết đặt lại mật khẩu đang trên đường tới{" "}
                        <strong>{email}</strong>.
                    </>
                ) : (
                    <>
                        Nhập email giảng viên bạn dùng để đăng nhập cổng PiEMind.
                    </>
                )
            }
        >
            {sent ? (
                <PortalAuthDone
                    icon={MailCheck}
                    title="Vui lòng kiểm tra hộp thư"
                    copy={
                        <>
                            Nếu <strong>{email}</strong> là email giảng viên đã
                            đăng ký, chúng tôi vừa gửi liên kết đặt lại mật khẩu.
                            Liên kết chỉ sử dụng được một lần và hết hạn sau 1
                            giờ.
                        </>
                    }
                    actions={
                        <>
                            <Button
                                variant="outline"
                                disabled={submitting}
                                onClick={() => void send(email.trim())}
                            >
                                {submitting ? "Đang gửi…" : "Gửi lại liên kết"}
                            </Button>
                            <Link to="/login">
                                <Button>Đăng nhập</Button>
                            </Link>
                        </>
                    }
                >
                    {error && <PortalAuthAlert>{error}</PortalAuthAlert>}
                </PortalAuthDone>
            ) : (
                <form onSubmit={submit} className="portal-auth-form">
                    <PortalAuthField
                        label="Email giảng viên"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="Email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                    />
                    {error && <PortalAuthAlert>{error}</PortalAuthAlert>}
                    <PortalAuthSubmit busy={submitting}>
                        {submitting
                            ? "Đang gửi liên kết…"
                            : "Gửi liên kết đặt lại mật khẩu"}
                    </PortalAuthSubmit>
                    <PortalAuthHint>
                        Vì lý do bảo mật, chúng tôi không cho biết email này đã
                        có tài khoản giảng viên hay chưa.
                    </PortalAuthHint>
                </form>
            )}
            <p className="portal-auth-foot">
                Nhớ mật khẩu?{" "}
                <Link to="/login" className="portal-auth-link">
                    Đăng nhập
                </Link>
            </p>
        </InstructorAuthScreen>
    );
}
