import { PortalLoginForm } from "@fe/components/ui/portal-login-form";
import { useLogin } from "@/features/auth/hook/useLogin";

export function LoginForm() {
    const login = useLogin();
    return <PortalLoginForm {...login} forgotPassword />;
}
