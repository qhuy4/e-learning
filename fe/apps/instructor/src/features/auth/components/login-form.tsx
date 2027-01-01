import { PortalLoginForm } from "@fe/components/ui/portal-login-form";
import { GoogleIdentityButton } from "@fe/components/ui/google-identity-button";
import { useLogin } from "@/features/auth/hook/useLogin";

export function LoginForm() {
    const { login, loading, error } = useLogin();

    async function loginWithGoogle(credential: string) {
        if (loading) return;
        try {
            await login({ credential });
            // PublicRoute redirects to the dashboard when the session is stored.
        } catch {
            // useLogin displays the error in the same form as password login.
        }
    }

    return (
        <>
            <PortalLoginForm login={login} loading={loading} error={error} forgotPassword />
            {import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() && (
                <>
                    <div className="portal-auth-divider">hoặc</div>
                    <GoogleIdentityButton
                        className="portal-auth-google"
                        errorClassName="portal-auth-alert"
                        shape="rectangular"
                        disabled={loading}
                        onCredential={loginWithGoogle}
                    />
                </>
            )}
        </>
    );
}
