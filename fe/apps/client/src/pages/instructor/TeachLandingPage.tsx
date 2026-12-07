import React, { useState } from "react";
import {
    Award,
    BadgeCheck,
    BookOpen,
    CalendarDays,
    CheckCircle2,
    Clock,
    Send,
    ShieldCheck,
    UserRound,
    Users,
    Wallet,
} from "lucide-react";
import { instructorService } from "@/features/instructor/services/instructor.service";
import { TeachLandingHero } from "./TeachLandingHero";
import "./teach-landing.css";

function getErrorMessage(error: unknown, fallback: string) {
    const err = error as {
        response?: {
            data?: { error?: { message?: string }; message?: string };
        };
        message?: string;
    };
    return (
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        err.message ||
        fallback
    );
}

const steps = [
    {
        title: "Gửi email",
        description: "Nhận liên kết ứng tuyển",
    },
    {
        title: "Hoàn thiện hồ sơ",
        description: "Giới thiệu & chứng chỉ",
    },
    {
        title: "Xét duyệt",
        description: "Ban tuyển dụng kiểm tra",
    },
    {
        title: "Kích hoạt",
        description: "Nhận học viên phù hợp",
    },
];

const requirements = [
    {
        icon: UserRound,
        title: "Thông tin giới thiệu",
        description:
            "Họ tên, tiêu đề chuyên môn, giới thiệu bản thân, website hoặc portfolio nếu có.",
    },
    {
        icon: Award,
        title: "Chứng chỉ & bằng cấp",
        description:
            "Ít nhất một chứng chỉ kèm tên, đơn vị cấp, ngày cấp. Hỗ trợ PDF, JPG, PNG hoặc WEBP tối đa 5MB.",
    },
    {
        icon: BookOpen,
        title: "Kinh nghiệm giảng dạy",
        description:
            "Mô tả kinh nghiệm, nhóm học viên và phong cách giảng dạy bạn tự tin nhất.",
    },
    {
        icon: ShieldCheck,
        title: "Hồ sơ trung thực",
        description:
            "Thông tin và chứng chỉ được kiểm tra trước khi hồ sơ được duyệt.",
    },
];

const benefits = [
    {
        icon: BadgeCheck,
        title: "Hồ sơ Giảng viên được xác thực",
        description:
            "Chứng chỉ và thông tin giảng dạy được xét duyệt trước khi hiển thị tới học viên.",
    },
    {
        icon: Users,
        title: "Gợi ý học viên phù hợp",
        description:
            "Học viên tìm Giảng viên theo chứng chỉ, kỹ năng và nhu cầu học tập.",
    },
    {
        icon: CalendarDays,
        title: "Chủ động lịch dạy",
        description:
            "Thiết lập lịch rảnh và quản lý các buổi học trực tuyến trên Instructor Site.",
    },
    {
        icon: Wallet,
        title: "Quản lý thu nhập",
        description:
            "Theo dõi doanh thu khóa học và buổi dạy trong trang quản lý của Giảng viên.",
    },
];

export const TeachLandingPage: React.FC = () => {
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setLoading(true);
        setErrorMessage(null);

        try {
            await instructorService.sendInvite(
                email,
                fullName.trim() || undefined,
            );
            setSubmitted(true);
        } catch (err: unknown) {
            setErrorMessage(
                getErrorMessage(
                    err,
                    "Có lỗi xảy ra khi gửi email. Vui lòng thử lại sau.",
                ),
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="teach-page bg-background pb-16 text-foreground">
            <div className="client-page client-page-wide pt-7 sm:pt-8">
                <TeachLandingHero />

                <ol
                    aria-label="Các bước ứng tuyển"
                    className="teach-card mb-6 grid grid-cols-2 gap-4 p-4 sm:p-6 lg:grid-cols-4"
                >
                    {steps.map((step, index) => (
                        <li
                            key={step.title}
                            className="flex items-start gap-2.5"
                        >
                            <span
                                className="teach-marker size-8 text-sm font-bold"
                                aria-hidden
                            >
                                {index + 1}
                            </span>
                            <div>
                                <p className="text-sm font-bold">
                                    {step.title}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {step.description}
                                </p>
                            </div>
                        </li>
                    ))}
                </ol>

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        <section
                            id="instructor-invite"
                            className="teach-card scroll-mt-24 p-6 sm:p-8"
                        >
                            <div className="mb-6">
                                <div>
                                    <h2 className="text-xl font-extrabold text-m3-on-surface">
                                        Bắt đầu ứng tuyển
                                    </h2>
                                    <p className="mt-1 text-sm text-m3-on-surface-variant">
                                        Nhập email để nhận liên kết hoàn thiện
                                        hồ sơ Giảng viên.
                                    </p>
                                </div>
                            </div>

                            {submitted ? (
                                <div className="teach-muted-panel p-6 text-center">
                                    <div className="teach-marker mx-auto mb-3 size-12">
                                        <CheckCircle2
                                            className="size-6"
                                            aria-hidden
                                        />
                                    </div>
                                    <h3 className="text-lg font-extrabold text-m3-on-surface">
                                        Kiểm tra hộp thư của bạn
                                    </h3>
                                    <p className="mx-auto mt-2 max-w-md text-sm text-m3-on-surface-variant">
                                        Chúng tôi đã gửi liên kết ứng tuyển tới{" "}
                                        <strong className="text-m3-on-surface">
                                            {email}
                                        </strong>
                                        . Liên kết có hiệu lực trong 24 giờ và
                                        chỉ dùng được một lần.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSubmitted(false);
                                            setEmail("");
                                            setFullName("");
                                        }}
                                        className="teach-button-outline mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold"
                                    >
                                        Gửi lại cho email khác
                                    </button>
                                </div>
                            ) : (
                                <form
                                    onSubmit={handleSubmit}
                                    className="space-y-4"
                                >
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <label
                                                htmlFor="instructor-name"
                                                className="text-sm font-bold text-m3-on-surface"
                                            >
                                                Họ và tên
                                            </label>
                                            <input
                                                id="instructor-name"
                                                type="text"
                                                maxLength={255}
                                                value={fullName}
                                                onChange={(e) =>
                                                    setFullName(e.target.value)
                                                }
                                                placeholder="Nguyễn Văn A"
                                                className="teach-field"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label
                                                htmlFor="instructor-email"
                                                className="text-sm font-bold text-m3-on-surface"
                                            >
                                                Email liên hệ{" "}
                                                <span className="text-m3-primary">
                                                    *
                                                </span>
                                            </label>
                                            <input
                                                id="instructor-email"
                                                type="email"
                                                required
                                                value={email}
                                                onChange={(e) =>
                                                    setEmail(e.target.value)
                                                }
                                                placeholder="name@example.com"
                                                className="teach-field"
                                            />
                                        </div>
                                    </div>

                                    <div className="teach-muted-panel p-4 text-sm text-muted-foreground">
                                        <p className="flex items-start gap-2">
                                            <Clock
                                                className="mt-0.5 size-4 shrink-0"
                                                aria-hidden
                                            />
                                            Liên kết ứng tuyển có hiệu lực 24
                                            giờ. Nếu email đã có hồ sơ đang chờ
                                            duyệt, hệ thống sẽ thông báo để bạn
                                            kiểm tra lại.
                                        </p>
                                    </div>

                                    {errorMessage && (
                                        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                                            {errorMessage}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="teach-button inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold transition-colors disabled:opacity-50"
                                    >
                                        {loading
                                            ? "Đang gửi liên kết..."
                                            : "Nhận liên kết ứng tuyển"}
                                        {!loading && (
                                            <Send
                                                className="size-4"
                                                aria-hidden
                                            />
                                        )}
                                    </button>
                                </form>
                            )}
                        </section>

                        <section className="teach-card p-6 sm:p-8">
                            <div className="mb-5">
                                <div>
                                    <h2 className="text-xl font-extrabold text-m3-on-surface">
                                        Hồ sơ cần chuẩn bị
                                    </h2>
                                    <p className="mt-1 text-sm text-m3-on-surface-variant">
                                        Chuẩn bị trước để hoàn thiện đơn ứng
                                        tuyển nhanh hơn.
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {requirements.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <div
                                            key={item.title}
                                            className="teach-muted-panel p-4"
                                        >
                                            <div className="teach-marker mb-2 size-9">
                                                <Icon
                                                    className="size-5"
                                                    aria-hidden
                                                />
                                            </div>
                                            <h3 className="text-sm font-bold text-m3-on-surface">
                                                {item.title}
                                            </h3>
                                            <p className="mt-1 text-xs leading-relaxed text-m3-on-surface-variant">
                                                {item.description}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <section
                            id="instructor-process"
                            className="teach-card scroll-mt-24 p-6 sm:p-8"
                        >
                            <div className="mb-5">
                                <div>
                                    <h2 className="text-xl font-extrabold text-m3-on-surface">
                                        Quy trình xét duyệt
                                    </h2>
                                    <p className="mt-1 text-sm text-m3-on-surface-variant">
                                        Hồ sơ được xem xét thủ công bởi ban
                                        tuyển dụng PiEMind.
                                    </p>
                                </div>
                            </div>
                            <ol className="space-y-3">
                                {[
                                    "Gửi email để nhận liên kết ứng tuyển trong 24 giờ.",
                                    "Hoàn thiện thông tin giới thiệu và tải lên ít nhất một chứng chỉ.",
                                    "Ban tuyển dụng kiểm tra hồ sơ; có thể yêu cầu bổ sung qua email.",
                                    "Hồ sơ được duyệt sẽ nhận liên kết kích hoạt tài khoản Giảng viên trong 7 ngày.",
                                ].map((item, index) => (
                                    <li
                                        key={item}
                                        className="flex items-start gap-3"
                                    >
                                        <span
                                            className="teach-marker mt-0.5 size-6 text-xs font-bold"
                                            aria-hidden
                                        >
                                            {index + 1}
                                        </span>
                                        <p className="text-sm text-m3-on-surface-variant">
                                            {item}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        </section>

                        <p className="px-2 text-center text-xs leading-relaxed text-m3-on-surface-variant/80">
                            Bằng việc gửi email, bạn đồng ý để PiEMind liên hệ
                            về hồ sơ Giảng viên và xử lý thông tin theo chính
                            sách bảo mật của nền tảng.
                        </p>
                    </div>

                    <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-24">
                        <section className="teach-card p-6">
                            <div className="mb-5 flex items-center gap-2">
                                <h2 className="text-lg font-extrabold text-m3-on-surface">
                                    Quyền lợi Giảng viên
                                </h2>
                            </div>
                            <div className="space-y-4">
                                {benefits.map((benefit) => {
                                    const Icon = benefit.icon;
                                    return (
                                        <div
                                            key={benefit.title}
                                            className="flex items-start gap-3"
                                        >
                                            <div className="teach-marker mt-0.5 size-8">
                                                <Icon
                                                    className="size-4"
                                                    aria-hidden
                                                />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-m3-on-surface">
                                                    {benefit.title}
                                                </h3>
                                                <p className="mt-1 text-xs leading-relaxed text-m3-on-surface-variant">
                                                    {benefit.description}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <section className="teach-card p-6">
                            <div className="mb-3 flex items-center gap-2">
                                <h2 className="text-base font-extrabold text-m3-on-surface">
                                    Minh bạch & bảo mật
                                </h2>
                            </div>
                            <p className="text-sm leading-relaxed text-m3-on-surface-variant">
                                Chứng chỉ và thông tin cá nhân chỉ được sử dụng
                                cho quá trình xét duyệt. Bạn có thể liên hệ ban
                                tuyển dụng nếu cần cập nhật hoặc rút hồ sơ.
                            </p>
                        </section>

                        <section className="teach-card flex flex-wrap items-center justify-between gap-3 p-5">
                            <div>
                                <p className="text-sm font-bold text-m3-on-surface">
                                    Sẵn sàng ứng tuyển?
                                </p>
                                <p className="text-xs text-m3-on-surface-variant">
                                    Bắt đầu bằng email của bạn
                                </p>
                            </div>
                            <a
                                href="#instructor-invite"
                                className="teach-button-outline shrink-0 rounded-lg px-4 py-2 text-xs font-bold transition-colors"
                            >
                                Bắt đầu
                            </a>
                        </section>
                    </aside>
                </div>
            </div>
        </div>
    );
};
