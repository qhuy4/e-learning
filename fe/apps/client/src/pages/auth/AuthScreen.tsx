import { useId, useState, type ComponentProps, type ReactNode } from "react";
import {
    ChartNoAxesColumnIncreasing,
    CirclePlay,
    Eye,
    EyeOff,
    GraduationCap,
    Layers3,
    LoaderCircle,
    LockKeyhole,
    Mail,
    UserRound,
} from "lucide-react";
import { Input } from "@fe/components/ui/input";
import { Button } from "@fe/components/ui/button";
import { isAxiosError } from "axios";
import "./auth-screen.css";

export const passwordHint =
    "Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và ký tự đặc biệt.";
export const isStrongPassword = (value: string) =>
    value.length >= 8 &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /[^A-Za-z0-9]/.test(value);

export function authError(error: unknown) {
    const payload = isAxiosError(error)
        ? error.response?.data?.error
        : undefined;
    return {
        code: payload?.code as string | undefined,
        reason: payload?.details?.reason as string | undefined,
        unavailable:
            isAxiosError(error) &&
            (!error.response || error.response.status >= 500),
    };
}

export function AuthScreen({
    title,
    description,
    children,
    mode = "login",
}: {
    title: string;
    description: ReactNode;
    children: ReactNode;
    mode?: "login" | "register";
}) {
    const registering = mode === "register";
    return (
        <section className={`auth-screen auth-screen--${mode}`}>
            <div className="auth-screen-layout client-page">
                <AuthIntro registering={registering} />
                <div className="auth-screen-panel">
                    <h1>{title}</h1>
                    <p className="auth-screen-description">{description}</p>
                    <div className="auth-screen-form">{children}</div>
                </div>
            </div>
        </section>
    );
}

const learningBenefits = [
    {
        icon: CirclePlay,
        title: "Khóa học đa dạng",
        description: "Chọn chủ đề và trình độ phù hợp với bạn.",
    },
    {
        icon: ChartNoAxesColumnIncreasing,
        title: "Theo dõi tiến độ",
        description: "Theo dõi bài đã học và tiếp tục theo lộ trình.",
    },
    {
        icon: Layers3,
        title: "Học cùng giảng viên",
        description: "Luyện tập qua các khóa học và buổi học 1:1.",
    },
];

function AuthIntro({ registering }: { registering: boolean }) {
    return (
        <aside className="auth-screen-intro">
            <p className="auth-screen-kicker">
                {registering ? (
                    <GraduationCap size={18} aria-hidden />
                ) : (
                    <span aria-hidden />
                )}
                Nền tảng học tập trực tuyến
            </p>
            <p className="auth-screen-intro-title">
                <span className="auth-screen-title-line">
                    {registering ? "Học hiệu quả hơn" : "Học hiệu quả,"}
                </span>{" "}
                {!registering && (
                    <span className="auth-screen-title-line">
                        phát triển kỹ năng{" "}
                    </span>
                )}
                <span className="auth-screen-title-line">
                    cùng <strong>PiEMind</strong>
                </span>
            </p>
            <p className="auth-screen-intro-copy">
                {registering
                    ? "Khám phá các khóa học, luyện tập và phát triển kỹ năng theo lộ trình cá nhân."
                    : "Khóa học theo trình độ và công cụ luyện tập giúp bạn tiến bộ mỗi ngày."}
            </p>
            {registering && (
                <ul className="auth-screen-benefits">
                    {learningBenefits.map(
                        ({ icon: Icon, title, description }) => (
                            <li key={title}>
                                <span className="auth-screen-benefit-icon">
                                    <Icon size={21} aria-hidden />
                                </span>
                                <div>
                                    <strong>{title}</strong>
                                    <p>{description}</p>
                                </div>
                            </li>
                        ),
                    )}
                </ul>
            )}
            <img
                className="auth-screen-illustration"
                src={
                    registering
                        ? "/auth-register-books.png"
                        : "/auth-login-books.png"
                }
                alt=""
                width={registering ? 385 : 567}
                height={registering ? 245 : 277}
            />
        </aside>
    );
}

export function AuthField({
    label,
    password = false,
    hideLabel = false,
    ...input
}: Omit<ComponentProps<typeof Input>, "id"> & {
    label: string;
    password?: boolean;
    hideLabel?: boolean;
}) {
    const id = useId();
    const [shown, setShown] = useState(false);
    const ToggleIcon = shown ? EyeOff : Eye;
    const FieldIcon = password
        ? LockKeyhole
        : input.type === "email"
          ? Mail
          : UserRound;
    return (
        <div className="grid min-w-0 gap-1.5">
            <label
                className={hideLabel ? "sr-only" : "auth-screen-field-label"}
                htmlFor={id}
            >
                {label}
            </label>
            <div className="auth-screen-input-wrap">
                <FieldIcon
                    className="auth-screen-field-icon"
                    size={18}
                    aria-hidden
                />
                <Input
                    {...input}
                    id={id}
                    type={password ? (shown ? "text" : "password") : input.type}
                    className={`auth-screen-input ${password ? "auth-screen-input--password" : ""}`}
                />
                {password && (
                    <button
                        type="button"
                        aria-label={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        aria-controls={id}
                        className="auth-screen-password-toggle"
                        onClick={() => setShown((value) => !value)}
                    >
                        <ToggleIcon size={17} aria-hidden />
                    </button>
                )}
            </div>
        </div>
    );
}

export function AuthSubmit({
    busy,
    children,
}: {
    busy: boolean;
    children: ReactNode;
}) {
    return (
        <Button type="submit" disabled={busy} className="auth-screen-submit">
            {busy && (
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
            )}
            {children}
        </Button>
    );
}

export function AuthAlert({ children }: { children: ReactNode }) {
    return (
        <div
            role="alert"
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-sm leading-relaxed text-destructive"
        >
            {children}
        </div>
    );
}
