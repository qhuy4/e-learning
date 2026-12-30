import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useGoogleLogin } from "../hooks/use-google-login";

const GSI_SRC = "https://accounts.google.com/gsi/client";
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

interface CredentialResponse {
    credential: string;
}

interface GoogleIdApi {
    initialize(config: {
        client_id: string;
        callback: (response: CredentialResponse) => void;
    }): void;
    renderButton(
        parent: HTMLElement,
        options: {
            type?: "standard" | "icon";
            theme?: "outline" | "filled_blue" | "filled_black";
            size?: "large" | "medium" | "small";
            text?: "signin_with" | "signup_with" | "continue_with";
            shape?: "rectangular" | "pill" | "circle" | "square";
            locale?: string;
            width?: number;
        },
    ): void;
}

declare global {
    interface Window {
        google?: {
            accounts?: { id?: GoogleIdApi };
        };
    }
}

let gsiScript: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
    if (window.google?.accounts?.id) return Promise.resolve();
    gsiScript ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = GSI_SRC;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => {
            gsiScript = null;
            reject(new Error("Failed to load Google Identity Services."));
        };
        document.head.appendChild(script);
    });
    return gsiScript;
}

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

/**
 * Official "Sign in with Google" button (Google Identity Services credential
 * flow). Renders nothing when VITE_GOOGLE_CLIENT_ID is not configured so the
 * login page keeps working with email + password only.
 */
export function GoogleLoginButton({ onSuccess }: { onSuccess: () => void }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const onSuccessRef = useRef(onSuccess);
    const [loadFailed, setLoadFailed] = useState(false);
    const { mutate, isError, error } = useGoogleLogin();

    useEffect(() => {
        onSuccessRef.current = onSuccess;
    }, [onSuccess]);

    useEffect(() => {
        if (!GOOGLE_CLIENT_ID) return;

        let cancelled = false;
        loadGoogleScript()
            .then(() => {
                const idApi = window.google?.accounts?.id;
                const container = containerRef.current;
                if (cancelled || !idApi || !container) return;

                idApi.initialize({
                    client_id: GOOGLE_CLIENT_ID,
                    callback: ({ credential }) => {
                        mutate(credential, {
                            onSuccess: () => onSuccessRef.current(),
                        });
                    },
                });
                idApi.renderButton(container, {
                    type: "standard",
                    theme: "outline",
                    size: "large",
                    text: "continue_with",
                    shape: "pill",
                    locale: "vi",
                    width: container.clientWidth || 320,
                });
            })
            .catch(() => {
                if (!cancelled) setLoadFailed(true);
            });

        return () => {
            cancelled = true;
        };
    }, [mutate]);

    if (!GOOGLE_CLIENT_ID) return null;

    return (
        <div className="grid gap-2">
            <div ref={containerRef} className="auth-screen-google" />
            {loadFailed && (
                <p className="auth-screen-google-error">
                    Không tải được nút đăng nhập Google. Vui lòng kiểm tra kết
                    nối mạng và thử lại.
                </p>
            )}
            {isError && (
                <p className="auth-screen-google-error">
                    {googleErrorMessage(error)}
                </p>
            )}
        </div>
    );
}
