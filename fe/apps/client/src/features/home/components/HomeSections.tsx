import { Link } from "react-router";
import {
    ArrowRight,
    BookOpenCheck,
    ChartNoAxesColumnIncreasing,
    GraduationCap,
    MessageSquareText,
    MonitorPlay,
    Star,
    Target,
    UsersRound,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@fe/components/ui/avatar";
import { homeInstructorAvatar, type HomeInstructor } from "../home-data";

type HomeMetrics = {
    students?: number;
    courses?: number;
    instructors?: number;
};

export function HomeRoadmap({
    english,
    metrics,
}: {
    english: boolean;
    metrics: HomeMetrics;
}) {
    const stats = [
        {
            value: metrics.students,
            label: english ? "Enrolled learners" : "Học viên đã ghi danh",
            Icon: UsersRound,
        },
        {
            value: metrics.courses,
            label: english ? "Published courses" : "Khóa học công khai",
            Icon: MonitorPlay,
        },
        {
            value: metrics.instructors,
            label: english ? "Verified instructors" : "Giảng viên xác thực",
            Icon: GraduationCap,
        },
    ].filter(({ value }) => value != null);

    return (
        <div className="home-roadmap-row" data-has-metrics={!!stats.length}>
            <section className="home-roadmap">
                <img
                    src="/home/learning-path.png"
                    alt=""
                    width={173}
                    height={125}
                    loading="lazy"
                />
                <div className="home-roadmap-copy">
                    <h2>
                        {english
                            ? "Build a learning plan that fits you"
                            : "Xây dựng lộ trình học cho riêng bạn"}
                    </h2>
                    <p>
                        {english
                            ? "Assess your skills and discover courses and instructors that fit your goals."
                            : "Đánh giá năng lực, tìm khóa học và kết nối với giảng viên phù hợp mục tiêu của bạn."}
                    </p>
                    <div className="home-actions">
                        <Link
                            className="home-button home-button-primary"
                            to="/skill-match#skill-assessment"
                        >
                            {english ? "Start assessment" : "Bắt đầu đánh giá"}{" "}
                            <ArrowRight size={15} aria-hidden />
                        </Link>
                        <Link
                            className="home-button home-button-outline"
                            to="/courses"
                        >
                            {english ? "Explore courses" : "Khám phá khóa học"}
                        </Link>
                    </div>
                </div>
            </section>
            {stats.length > 0 && (
                <dl
                    className="home-metrics"
                    aria-label={
                        english
                            ? "PiEMind at a glance"
                            : "PiEMind qua các con số"
                    }
                >
                    {stats.map(({ label, value, Icon }) => (
                        <div key={label}>
                            <Icon size={24} aria-hidden />
                            <dd>
                                {value?.toLocaleString(
                                    english ? "en" : "vi-VN",
                                )}
                            </dd>
                            <dt>{label}</dt>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}

export function HomeBenefits({ english }: { english: boolean }) {
    const benefits = [
        {
            Icon: BookOpenCheck,
            title: english ? "Flexible learning" : "Học linh hoạt",
            detail: english
                ? "Study on your schedule with lessons you can revisit."
                : "Chủ động thời gian và xem lại bài học khi cần.",
        },
        {
            Icon: ChartNoAxesColumnIncreasing,
            title: english ? "Track your progress" : "Theo dõi tiến độ",
            detail: english
                ? "Review completed lessons and quiz results."
                : "Xem bài học đã hoàn thành và kết quả bài kiểm tra.",
        },
        {
            Icon: Target,
            title: english ? "Focus on your goals" : "Nội dung thực tế",
            detail: english
                ? "Pick a course for work, communication or exam preparation."
                : "Tìm nội dung phù hợp cho công việc, giao tiếp và luyện thi.",
        },
        {
            Icon: MessageSquareText,
            title: english ? "Ask your instructor" : "Hỏi đáp cùng giảng viên",
            detail: english
                ? "Ask questions in the lesson discussion as you learn."
                : "Đặt câu hỏi ngay trong phần thảo luận bài học.",
        },
    ];
    return (
        <section className="home-section" aria-labelledby="home-benefits-title">
            <div className="home-section-heading">
                <h2 id="home-benefits-title">
                    {english
                        ? "Why learn with PiEMind?"
                        : "Vì sao nên chọn PiEMind?"}
                </h2>
            </div>
            <ul className="home-benefits">
                {benefits.map(({ Icon, title, detail }) => (
                    <li key={title}>
                        <span className="home-benefit-icon">
                            <Icon size={20} aria-hidden />
                        </span>
                        <div>
                            <h3>{title}</h3>
                            <p>{detail}</p>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function HomeIntroduction({ english }: { english: boolean }) {
    return (
        <section
            className="home-introduction"
            aria-labelledby="home-introduction-title"
        >
            <div>
                <p className="home-introduction-label">
                    {english ? "About PiEMind" : "Về PiEMind"}
                </p>
                <h2 id="home-introduction-title">
                    {english
                        ? "Learn English for the situations you face every day"
                        : "Học tiếng Anh từ những tình huống bạn gặp mỗi ngày"}
                </h2>
            </div>
            <div className="home-introduction-copy">
                <p>
                    {english
                        ? "Writing an email to a colleague, preparing for an interview or making conversation on a trip can each be a good place to start. Pick a situation you want to handle more confidently and look for a course that covers it."
                        : "Viết email cho đồng nghiệp, chuẩn bị phỏng vấn hay trò chuyện khi đi du lịch đều có thể là điểm bắt đầu. Hãy chọn một tình huống bạn muốn xử lý tự tin hơn và tìm khóa học có nội dung phù hợp."}
                </p>
                <p>
                    {english
                        ? "If a course offers a preview, try a lesson to get a feel for how it is taught. You can also book a one-to-one session for speaking practice and personal feedback."
                        : "Nếu khóa học có bài xem trước, bạn có thể học thử để làm quen với cách giảng. Khi muốn luyện nói và nhận góp ý cụ thể, bạn có thể đặt một buổi học 1:1 với giảng viên."}
                </p>
                <Link className="home-text-link" to="/about">
                    {english ? "Get to know PiEMind" : "Tìm hiểu về PiEMind"}{" "}
                    <ArrowRight size={15} aria-hidden />
                </Link>
            </div>
        </section>
    );
}

const publicTagLabels: Record<string, string> = {
    BUSINESS_ENGLISH: "Tiếng Anh công việc",
    GENERAL_ENGLISH: "Tiếng Anh tổng quát",
    PRONUNCIATION: "Phát âm",
    SPEAKING: "Giao tiếp",
    WRITING: "Viết",
    VOCABULARY: "Từ vựng",
    GRAMMAR: "Ngữ pháp",
};

function HomeInstructorCard({
    instructor,
    english,
}: {
    instructor: HomeInstructor;
    english: boolean;
}) {
    const {
        id,
        name,
        headline,
        bio,
        avatarUrl,
        certificateTags,
        avgRating,
        reviewCount,
    } = instructor;
    const tags = certificateTags?.filter((tag) => tag.trim()).slice(0, 2) ?? [];
    const image = homeInstructorAvatar(avatarUrl);
    const initials = name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase();
    const rating =
        avgRating != null && avgRating > 0 && avgRating <= 5
            ? avgRating.toLocaleString(english ? "en" : "vi-VN", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
              })
            : null;
    const description = bio?.trim() || headline?.trim();

    return (
        <Link to={`/instructors/${id}/book`} className="home-instructor-card">
            <Avatar className="home-instructor-avatar" aria-hidden>
                {image && <AvatarImage src={image} alt="" loading="lazy" />}
                <AvatarFallback className="home-instructor-initials">
                    {initials}
                </AvatarFallback>
            </Avatar>
            <div className="home-instructor-copy">
                <h3>{name}</h3>
                {tags.length > 0 && (
                    <div className="home-instructor-tags">
                        {tags.map((tag) => (
                            <span key={tag}>
                                {(!english &&
                                    publicTagLabels[tag.toUpperCase()]) ||
                                    tag.replaceAll("_", " ")}
                            </span>
                        ))}
                    </div>
                )}
                {rating && (
                    <div className="home-rating home-instructor-rating">
                        <Star size={12} fill="currentColor" aria-hidden />
                        <strong>
                            {rating}
                            <span className="sr-only">
                                {english ? " out of 5 stars" : " trên 5 sao"}
                            </span>
                        </strong>
                        {!!reviewCount && (
                            <span>
                                (
                                {reviewCount.toLocaleString(
                                    english ? "en" : "vi-VN",
                                )}
                                )
                            </span>
                        )}
                    </div>
                )}
                {description && <p>{description}</p>}
            </div>
        </Link>
    );
}

export function HomeInstructors({
    english,
    ranked,
    instructors,
}: {
    english: boolean;
    ranked: boolean;
    instructors: HomeInstructor[];
}) {
    if (!instructors.length) return null;

    return (
        <section
            className="home-section"
            aria-labelledby="home-instructors-title"
        >
            <div className="home-section-heading">
                <div className="home-instructors-heading">
                    <h2 id="home-instructors-title">
                        {ranked
                            ? english
                                ? "Featured instructors"
                                : "Giảng viên nổi bật"
                            : english
                              ? "Meet our instructors"
                              : "Giảng viên trên PiEMind"}
                    </h2>
                    <p>
                        {english
                            ? "Get to know our verified instructors."
                            : "Tìm hiểu chuyên môn của các giảng viên đã xác thực."}
                    </p>
                </div>
                <Link to="/instructors" className="home-text-link">
                    {english ? "View all instructors" : "Xem tất cả giảng viên"}{" "}
                    <ArrowRight size={15} aria-hidden />
                </Link>
            </div>
            <ul className="home-instructors">
                {instructors.map((instructor) => (
                    <li key={instructor.id}>
                        <HomeInstructorCard
                            instructor={instructor}
                            english={english}
                        />
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function HomeInvitations({ english }: { english: boolean }) {
    const items = [
        {
            id: "teach",
            img: "/home/teaching.png",
            to: "/become-instructors",
            title: english
                ? "Teach with PiEMind"
                : "Trở thành giảng viên cùng PiEMind",
            detail: english
                ? "Share your expertise and create courses for motivated learners."
                : "Chia sẻ chuyên môn và xây dựng khóa học cho cộng đồng học viên.",
            action: english ? "Become an instructor" : "Tìm hiểu cách đăng ký",
        },
        {
            id: "match",
            img: "/home/skill-match.png",
            to: "/skill-match",
            title: english ? "Connect through skills" : "Kết nối kỹ năng",
            detail: english
                ? "Understand your level and find the right next step."
                : "Hiểu rõ trình độ hiện tại và tìm hướng học phù hợp.",
            action: english ? "Explore skill matching" : "Khám phá ngay",
        },
    ];
    return (
        <div className="home-invitations">
            {items.map(({ id, img, to, title, detail, action }) => (
                <section
                    className={`home-invitation home-invitation-${id}`}
                    key={id}
                >
                    <img
                        src={img}
                        alt=""
                        width={127}
                        height={90}
                        loading="lazy"
                    />
                    <div>
                        <h2>{title}</h2>
                        <p>{detail}</p>
                        <Link
                            to={to}
                            className="home-button home-button-primary"
                        >
                            {action} <ArrowRight size={15} aria-hidden />
                        </Link>
                    </div>
                </section>
            ))}
        </div>
    );
}
