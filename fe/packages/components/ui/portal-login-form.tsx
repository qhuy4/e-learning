import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { LockKeyhole, Mail } from "lucide-react";
import {
    PortalAuthAlert,
    PortalAuthField,
    PortalAuthSubmit,
} from "@fe/components/ui/portal-auth-screen";

export function PortalLoginForm({ login, loading, error, forgotPassword = false }: {
    login: (credentials: { email: string; password: string }) => Promise<unknown>;
    loading: boolean;
    error: string | null;
    forgotPassword?: boolean;
}) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const navigate = useNavigate();

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (loading) return;

        try {
            await login({ email, password });
            navigate("/", { replace: true });
        } catch {
            // useLogin đã chuyển lỗi thành thông báo hiển thị trên form.
        }
    }

    return (
        <form onSubmit={handleSubmit} className="portal-auth-form">
            <PortalAuthField
                label="Email"
                name="email"
                type="email"
                icon={Mail}
                autoComplete="email"
                placeholder="Email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
            />
            <PortalAuthField
                label="Mật khẩu"
                name="password"
                password
                icon={LockKeyhole}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
            />
            {error && <PortalAuthAlert>{error}</PortalAuthAlert>}
            {forgotPassword && (
                <Link to="/forgot-password" className="portal-auth-forgot">
                    Quên mật khẩu?
                </Link>
            )}
            <PortalAuthSubmit busy={loading}>
                {loading ? "Đang đăng nhập…" : "Đăng nhập"}
            </PortalAuthSubmit>
        </form>
    );
}
