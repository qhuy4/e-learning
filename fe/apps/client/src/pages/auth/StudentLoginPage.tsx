import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useLogin } from "@/features/auth/hooks/use-login";
import { GoogleLoginButton } from "@/features/auth/components/GoogleLoginButton";
import {
    AuthAlert,
    AuthField,
    AuthScreen,
    AuthSubmit,
    authError,
} from "./AuthScreen";

export const StudentLoginPage = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const login = useLogin();
    const { code, reason, unavailable } = authError(login.error);
    const redirect = params.get("redirect");
    const destination =
        redirect && /^\/(?![\\/])/.test(redirect) && !redirect.includes("\\")
            ? redirect
            : "/";
    const message =
        code === "EMAIL_VERIFICATION_REQUIRED"
            ? "Bạn cần xác thực email trước khi đăng nhập."
            : code === "ACCOUNT_BLOCKED"
              ? "Tài khoản của bạn đang bị khóa."
              : unavailable
                ? "Không kết nối được với hệ thống. Vui lòng thử lại."
                : "Email hoặc mật khẩu chưa đúng.";

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (login.isPending) return;
        login.mutate(
            { email: email.trim(), password },
            { onSuccess: () => navigate(destination, { replace: true }) },
        );
    }

    return (
        <AuthScreen
            title="Đăng nhập"
            description={
                <>
                    Chào mừng bạn quay trở lại <strong>PiEMind</strong>.
                </>
            }
        >
            <form onSubmit={submit} className="grid gap-4">
                <AuthField
                    label="Email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="Email của bạn"
                    hideLabel
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <AuthField
                    label="Mật khẩu"
                    name="password"
                    password
                    autoComplete="current-password"
                    placeholder="Mật khẩu"
                    hideLabel
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <Link
                    to="/student/forgot-password"
                    className="auth-screen-link auth-screen-forgot"
                >
                    Quên mật khẩu?
                </Link>
                {login.isError && (
                    <AuthAlert>
                        <p>{message}</p>
                        {code === "EMAIL_VERIFICATION_REQUIRED" && (
                            <Link
                                to={
                                    "/student/verify-email?email=" +
                                    encodeURIComponent(email.trim())
                                }
                                className="mt-1 inline-block font-semibold underline"
                            >
                                Gửi lại email xác thực
                            </Link>
                        )}
                        {code === "ACCOUNT_BLOCKED" && reason && (
                            <p className="mt-1">{reason}</p>
                        )}
                    </AuthAlert>
                )}
                <AuthSubmit busy={login.isPending}>
                    {login.isPending ? "Đang đăng nhập…" : "Đăng nhập"}
                </AuthSubmit>
            </form>
            <div className="auth-screen-divider">
                <span>hoặc</span>
            </div>
            <GoogleLoginButton
                onSuccess={() => navigate(destination, { replace: true })}
            />
            <p className="auth-screen-switch">
                Chưa có tài khoản?{" "}
                <Link to="/student/register" className="auth-screen-link">
                    Đăng ký
                </Link>
            </p>
        </AuthScreen>
    );
};
