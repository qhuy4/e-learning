import { useEffect, useRef, useState } from "react";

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

interface GoogleIdentityButtonProps {
    onCredential: (credential: string) => void;
    disabled?: boolean;
    shape?: "pill" | "rectangular";
    className?: string;
    errorClassName?: string;
}

export function GoogleIdentityButton({
    onCredential,
    disabled = false,
    shape = "pill",
    className,
    errorClassName,
}: GoogleIdentityButtonProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const callbackRef = useRef(onCredential);
    const [loadFailed, setLoadFailed] = useState(false);

    useEffect(() => {
        callbackRef.current = onCredential;
    }, [onCredential]);

    useEffect(() => {
        if (!GOOGLE_CLIENT_ID) return;

        let cancelled = false;
        const container = containerRef.current;
        if (!container) return;

        loadGoogleScript()
            .then(() => {
                if (cancelled) return;
                const idApi = window.google?.accounts?.id;
                if (!idApi) throw new Error("Google Identity Services unavailable");

                idApi.initialize({
                    client_id: GOOGLE_CLIENT_ID,
                    callback: ({ credential }) => {
                        if (!cancelled && !container.inert) callbackRef.current(credential);
                    },
                });
                idApi.renderButton(container, {
                    type: "standard",
                    theme: "outline",
                    size: "large",
                    text: "continue_with",
                    shape,
                    locale: "vi",
                    width: Math.min(container.clientWidth || 320, 400),
                });
            })
            .catch(() => {
                if (!cancelled) setLoadFailed(true);
            });

        return () => {
            cancelled = true;
            container.replaceChildren();
        };
    }, [shape]);

    if (!GOOGLE_CLIENT_ID) return null;
    if (loadFailed) {
        return (
            <p role="alert" className={errorClassName}>
                Không tải được nút đăng nhập Google. Vui lòng kiểm tra kết nối mạng và thử lại.
            </p>
        );
    }
    return <div ref={containerRef} className={className} inert={disabled} />;
}
