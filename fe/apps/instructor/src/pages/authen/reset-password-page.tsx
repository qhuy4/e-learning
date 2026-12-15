import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { KeyRound, LockKeyhole, ShieldAlert } from "lucide-react";
import { authService } from "@/features/auth/service/authService.ts";
import { recoveryErrorMessage } from "@fe/lib/auth-error";
import { isStrongPassword, passwordHint } from "@fe/lib/password-rule";
import { Button } from "@fe/components/ui/button";
import {
    PortalAuthAlert,
    PortalAuthDone,
    PortalAuthField,
    PortalAuthHint,
    PortalAuthSubmit,
} from "@fe/components/ui/portal-auth-screen";
import { InstructorAuthScreen } from "./instructor-auth-screen.tsx";

export default function ResetPasswordPage() {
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
            setError(
                "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
            );
            return;
        }
        if (!isStrongPassword(password)) {
            setError(`Mật khẩu mới không đạt yêu cầu. ${passwordHint}`);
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
            .catch((err) => setError(recoveryErrorMessage(err)))
            .finally(() => setSubmitting(false));
    }

    if (!token && !success) {
        return (
            <InstructorAuthScreen
                panelTitle="Liên kết không hợp lệ"
                panelDescription="Liên kết đặt lại mật khẩu thiếu mã xác thực hoặc đã hết hạn."
            >
                <PortalAuthDone
                    icon={ShieldAlert}
                    title="Vui lòng yêu cầu liên kết mới"
                    copy="Liên kết chỉ sử dụng được một lần. Bạn hãy gửi lại yêu cầu đặt lại mật khẩu."
                    actions={
                        <>
                            <Link to="/forgot-password">
                                <Button>Gửi lại yêu cầu</Button>
                            </Link>
                            <Link to="/login">
                                <Button variant="outline">Đăng nhập</Button>
                            </Link>
                        </>
                    }
                />
            </InstructorAuthScreen>
        );
    }

    if (success) {
        return (
            <InstructorAuthScreen
                panelTitle="Đã đổi mật khẩu"
                panelDescription="Mật khẩu mới đã được lưu. Hãy đăng nhập lại để tiếp tục làm việc."
            >
                <PortalAuthDone
                    icon={KeyRound}
                    title="Tài khoản đã sẵn sàng"
                    copy="Các phiên đăng nhập trước đó đã được đăng xuất để bảo mật tài khoản."
                    actions={
                        <Link to="/login">
                            <Button>Đăng nhập ngay</Button>
                        </Link>
                    }
                />
            </InstructorAuthScreen>
        );
    }

    return (
        <InstructorAuthScreen
            panelTitle="Đặt lại mật khẩu"
            panelDescription="Đặt mật khẩu mới cho tài khoản giảng viên PiEMind của bạn."
        >
            <form onSubmit={submit} className="portal-auth-form">
                <PortalAuthField
                    label="Mật khẩu mới"
                    name="password"
                    password
                    icon={LockKeyhole}
                    autoComplete="new-password"
                    placeholder="Mật khẩu mới"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                />
                <PortalAuthField
                    label="Nhập lại mật khẩu"
                    name="confirmPassword"
                    password
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                />
                <PortalAuthHint>{passwordHint}</PortalAuthHint>
                {error && <PortalAuthAlert>{error}</PortalAuthAlert>}
                <PortalAuthSubmit busy={submitting}>
                    {submitting ? "Đang lưu…" : "Đặt lại mật khẩu"}
                </PortalAuthSubmit>
            </form>
            <p className="portal-auth-foot">
                Không phải yêu cầu của bạn?{" "}
                <Link to="/login" className="portal-auth-link">
                    Quay lại đăng nhập
                </Link>
            </p>
        </InstructorAuthScreen>
    );
}
