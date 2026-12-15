import { ArrowRight, CheckCircle2, GraduationCap } from "lucide-react";
import { buttonVariants } from "@fe/components/ui/button";

const highlights = [
    "Hồ sơ được xác thực",
    "Quản lý khóa học",
    "Chủ động lịch dạy",
];

export function TeachLandingHero() {
    return (
        <header className="teach-hero">
            <div className="teach-hero-copy">
                <p className="teach-hero-label">
                    <GraduationCap size={17} aria-hidden />
                    Chương trình giảng viên PiEMind
                </p>
                <h1>
                    Trở thành giảng viên{" "}
                    <span>
                        cùng <strong>PiEMind</strong>
                    </span>
                </h1>
                <p className="client-page-description teach-hero-description">
                    Chia sẻ chuyên môn, xây dựng khóa học và kết nối với học
                    viên phù hợp với thế mạnh giảng dạy của bạn.
                </p>
                <div className="teach-hero-actions">
                    <a
                        href="#instructor-invite"
                        className={buttonVariants() + " teach-button"}
                    >
                        Đăng ký giảng viên <ArrowRight size={16} aria-hidden />
                    </a>
                    <a
                        href="#instructor-process"
                        className={
                            buttonVariants({ variant: "outline" }) +
                            " teach-button-outline"
                        }
                    >
                        Tìm hiểu quy trình
                    </a>
                </div>
                <ul className="teach-hero-highlights">
                    {highlights.map((label) => (
                        <li key={label}>
                            <CheckCircle2 size={16} aria-hidden />
                            {label}
                        </li>
                    ))}
                </ul>
            </div>
            <img
                className="teach-hero-image"
                src="/teach-course-dashboard.png"
                width={485}
                height={353}
                alt=""
                fetchPriority="high"
            />
        </header>
    );
}
