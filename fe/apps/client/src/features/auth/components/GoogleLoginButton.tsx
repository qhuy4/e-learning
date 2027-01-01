import { isAxiosError } from "axios";
import { GoogleIdentityButton } from "@fe/components/ui/google-identity-button";
import { useGoogleLogin } from "../hooks/use-google-login";

function googleErrorMessage(error: unknown): string {
    const code = isAxiosError(error)
        ? (error.response?.data?.error?.code as string | undefined)
        : undefined;
    switch (code) {
        case "INVALID_GOOGLE_CREDENTIAL":
            return "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.";
        case "ACCOUNT_BLOCKED":
            return "Tài khoản của bạn đang bị khóa.";
        case "INVALID_PERMISSION":
            return "Tài khoản Google này không thể đăng nhập vào cổng học viên.";
        default:
            return "Không đăng nhập được bằng Google. Vui lòng thử lại.";
    }
}

export function GoogleLoginButton({ onSuccess }: { onSuccess: () => void }) {
    const { mutate, isError, error, isPending } = useGoogleLogin();

    return (
        <div className="grid gap-2">
            <GoogleIdentityButton
                className="auth-screen-google"
                errorClassName="auth-screen-google-error"
                disabled={isPending}
                onCredential={(credential) => mutate(credential, { onSuccess })}
            />
            {isError && (
                <p className="auth-screen-google-error" role="alert">
                    {googleErrorMessage(error)}
                </p>
            )}
        </div>
    );
}
