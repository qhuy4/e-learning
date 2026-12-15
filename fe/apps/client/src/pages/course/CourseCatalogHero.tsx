import { ArrowRight, BarChart3, BookOpen, PlaySquare } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@fe/components/ui/button";

export function CourseCatalogHero({
    total,
    signedIn,
}: {
    total?: number;
    signedIn: boolean;
}) {
    const highlights = [
        {
            icon: BookOpen,
            title: total === undefined ? "Khóa học" : `${total} khóa học`,
            detail: "Chương trình đa dạng",
        },
        { icon: BarChart3, title: "A1 – C1", detail: "Theo chuẩn CEFR" },
        {
            icon: PlaySquare,
            title: "Xem trước bài học",
            detail: "Với bài có bật xem thử",
        },
    ];

    return (
        <header className="course-catalog-hero">
            <div className="course-catalog-intro">
                <div>
                    <p className="course-catalog-kicker">
                        <BookOpen className="size-4" aria-hidden />
                        Tiếng Anh theo chuẩn CEFR
                    </p>
                    <h1>
                        Tìm lộ trình <span>tiếng Anh</span> phù hợp với bạn
                    </h1>
                    <p className="client-page-description course-catalog-lead">
                        Xem nội dung từng khóa từ A1 đến C1 để chọn chương trình
                        phù hợp với trình độ và mục tiêu học tiếng Anh của bạn.
                    </p>
                </div>
                <img
                    className="course-catalog-mascot"
                    src="/course-catalog-mascot.png"
                    alt=""
                    width={233}
                    height={255}
                />
                <ul className="course-catalog-highlights">
                    {highlights.map(({ icon: Icon, title, detail }) => (
                        <li key={title}>
                            <span className="course-catalog-highlight-icon">
                                <Icon className="size-[18px]" aria-hidden />
                            </span>
                            <span>
                                <strong>{title}</strong>
                                <small>{detail}</small>
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
            <aside className="course-catalog-tip">
                <div className="course-catalog-tip-title">
                    <img src="/logo.webp" alt="" width={40} height={40} />
                    <div>
                        <p>Gợi ý từ PiEMind</p>
                        <h2>Bạn chưa biết bắt đầu từ đâu?</h2>
                    </div>
                </div>
                <div className="course-catalog-tip-body">
                    <p className="client-page-description">
                        Chọn trình độ hiện tại để so sánh nội dung và học phí
                        của các khóa phù hợp. Nếu có bài xem trước, bạn có thể
                        học thử trước khi ghi danh.
                    </p>
                    <img
                        src="/course-catalog-levels.png"
                        alt=""
                        width={127}
                        height={133}
                    />
                </div>
                <div className="course-catalog-tip-actions">
                    <a
                        href="#course-filters"
                        className={
                            buttonVariants({ size: "sm" }) +
                            " course-catalog-action"
                        }
                    >
                        Xem danh sách{" "}
                        <ArrowRight className="size-4" aria-hidden />
                    </a>
                    <Link
                        className={
                            buttonVariants({ size: "sm", variant: "outline" }) +
                            " course-catalog-action-outline"
                        }
                        to={signedIn ? "/my-courses" : "/student/register"}
                    >
                        {signedIn ? "Khóa học của tôi" : "Tạo tài khoản"}
                        <ArrowRight className="size-4" aria-hidden />
                    </Link>
                </div>
            </aside>
        </header>
    );
}
