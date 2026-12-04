import {
    ArrowRight,
    BookOpen,
    CalendarDays,
    Compass,
    GraduationCap,
    Newspaper,
    Route,
    Target,
} from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@fe/components/ui/button";
import "./about-page.css";

const learningOptions = [
    {
        icon: BookOpen,
        title: "Học theo trình độ",
        description:
            "Chọn khóa học từ A1 đến C1, học từng bài và ôn lại kiến thức bằng quiz.",
        to: "/courses",
        action: "Xem khóa học",
    },
    {
        icon: CalendarDays,
        title: "Luyện tập cùng giảng viên",
        description:
            "Xem hồ sơ giảng viên và chọn khung giờ phù hợp để đặt lịch luyện tiếng Anh 1:1.",
        to: "/instructors",
        action: "Tìm giảng viên",
    },
    {
        icon: Newspaper,
        title: "Tìm cách học hiệu quả",
        description:
            "Đọc bài viết về phương pháp học và thực hành tiếng Anh ngoài giờ học.",
        to: "/blog",
        action: "Đọc bài viết",
    },
];

const values = [
    {
        icon: Compass,
        title: "Định hướng rõ ràng",
        description:
            "Công khai trình độ và nội dung từng khóa để bạn biết nên bắt đầu từ đâu.",
    },
    {
        icon: Target,
        title: "Học qua thực hành",
        description:
            "Củng cố kiến thức bằng bài tập và luyện cách sử dụng tiếng Anh trong tình huống thực tế.",
    },
    {
        icon: Route,
        title: "Chủ động về thời gian",
        description:
            "Tiếp tục từ bài đang học và chọn khung giờ phù hợp khi cần luyện tập cùng giảng viên.",
    },
];

function AboutHero() {
    return (
        <header className="about-hero">
            <div>
                <p className="about-eyebrow">
                    <GraduationCap size={17} aria-hidden /> Về PiEMind
                </p>
                <h1>
                    Học tiếng Anh <span>theo nhịp của bạn</span>
                </h1>
                <p className="client-page-description about-intro">
                    PiEMind kết hợp khóa học trực tuyến và buổi học 1:1 với
                    giảng viên. Bạn có thể tự học theo trình độ, theo dõi tiến
                    độ và đặt lịch khi cần luyện tập trực tiếp.
                </p>
                <div className="about-hero-actions">
                    <Link
                        to="/courses"
                        className={
                            buttonVariants({ size: "lg" }) + " about-primary"
                        }
                    >
                        Khám phá khóa học <ArrowRight size={17} aria-hidden />
                    </Link>
                    <Link
                        to="/instructors"
                        className={
                            buttonVariants({ size: "lg", variant: "outline" }) +
                            " about-secondary"
                        }
                    >
                        Tìm giảng viên
                    </Link>
                </div>
            </div>
            <div className="about-art" aria-hidden>
                <img
                    src="/about-study-books.png"
                    alt=""
                    width={259}
                    height={125}
                    fetchPriority="high"
                />
            </div>
        </header>
    );
}

export function AboutPage() {
    return (
        <div className="about-page client-page client-page-wide">
            <AboutHero />

            <section className="about-section" aria-labelledby="about-learning">
                <h2 id="about-learning">Bạn có thể học gì trên PiEMind?</h2>
                <div className="about-learning-grid">
                    {learningOptions.map(
                        ({ icon: Icon, title, description, to, action }) => (
                            <article className="about-learning-option" key={to}>
                                <span className="about-icon">
                                    <Icon size={19} aria-hidden />
                                </span>
                                <h3>{title}</h3>
                                <p>{description}</p>
                                <Link className="about-text-link" to={to}>
                                    {action}
                                    <ArrowRight size={15} aria-hidden />
                                </Link>
                            </article>
                        ),
                    )}
                </div>
            </section>

            <section
                className="about-section about-purpose"
                aria-labelledby="about-purpose"
            >
                <h2 id="about-purpose">Vì sao PiEMind được xây dựng?</h2>
                <div className="about-purpose-content">
                    <div>
                        <h3>Tầm nhìn</h3>
                        <p>
                            Giúp người học dễ bắt đầu và duy trì việc học tiếng
                            Anh, từ xây nền tảng đến luyện tập cho một mục tiêu
                            cụ thể.
                        </p>
                    </div>
                    <div>
                        <h3>Sứ mệnh</h3>
                        <p>
                            Giúp bạn chọn khóa học phù hợp, theo dõi tiến độ và
                            tiếp cận giảng viên khi muốn luyện giao tiếp hoặc
                            nhận góp ý.
                        </p>
                    </div>
                </div>
            </section>

            <section
                className="about-section about-values"
                aria-labelledby="about-values"
            >
                <h2 id="about-values">Giá trị cốt lõi</h2>
                <ul>
                    {values.map(({ icon: Icon, title, description }) => (
                        <li key={title}>
                            <span className="about-icon">
                                <Icon size={19} aria-hidden />
                            </span>
                            <div>
                                <h3>{title}</h3>
                                <p>{description}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="about-cta" aria-labelledby="about-cta">
                <div>
                    <h2 id="about-cta">Tìm khóa học phù hợp với bạn</h2>
                    <p>
                        Lọc theo trình độ và xem chương trình trước khi ghi
                        danh.
                    </p>
                </div>
                <Link
                    to="/courses"
                    className={
                        buttonVariants({ size: "lg" }) + " about-primary"
                    }
                >
                    Xem danh mục khóa học <ArrowRight size={17} aria-hidden />
                </Link>
            </section>
        </div>
    );
}
