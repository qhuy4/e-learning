import { useState } from "react";
import {
    ArrowRight,
    BookOpen,
    CalendarDays,
    ChartNoAxesColumnIncreasing,
    GraduationCap,
    Headphones,
    Languages,
    Mic,
    Network,
    Pencil,
    Search,
    Target,
    Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router";

const skills = [
    { vi: "Listening", en: "Listening", icon: Headphones },
    { vi: "Reading", en: "Reading", icon: BookOpen },
    { vi: "Writing", en: "Writing", icon: Pencil },
    { vi: "Speaking", en: "Speaking", icon: Mic },
    { vi: "Từ vựng", en: "Vocabulary", icon: Languages },
    { vi: "Ngữ pháp", en: "Grammar", icon: Network },
    { vi: "IELTS", en: "IELTS", icon: ChartNoAxesColumnIncreasing },
    { vi: "TOEIC", en: "TOEIC", icon: Target },
] as const;

const shortcuts = [6, 7, 3, 4, 5].map((index) => skills[index]);

function catalogSearch(query: string) {
    return `/courses?${new URLSearchParams({ q: query })}#course-filters`;
}

export function HomeHero({ english }: { english: boolean }) {
    const [query, setQuery] = useState("");
    const navigate = useNavigate();
    const label = english ? "Search English courses" : "Tìm khóa học tiếng Anh";

    return (
        <section className="home-hero" aria-labelledby="home-title">
            <div className="home-hero-art" aria-hidden>
                <img
                    src="/home/study-desk.png"
                    alt=""
                    width={520}
                    height={279}
                    fetchPriority="high"
                />
            </div>
            <div className="home-hero-copy">
                <p className="home-eyebrow">
                    <GraduationCap size={16} aria-hidden />{" "}
                    {english
                        ? "Learn English your way"
                        : "Học tiếng Anh cùng PiEMind"}
                </p>
                <h1 id="home-title">
                    {english
                        ? "Learn English effectively"
                        : "Học tiếng Anh hiệu quả"}{" "}
                    <span>
                        {english
                            ? "with a plan that fits."
                            : "với lộ trình phù hợp."}
                    </span>
                </h1>
                <p className="home-hero-description">
                    {english
                        ? "Find courses, practise with instructors and build a study plan around your current level and goals."
                        : "Khám phá khóa học, luyện tập cùng giảng viên và xây dựng lộ trình tiếng Anh theo trình độ, mục tiêu của bạn."}
                </p>
                <form
                    role="search"
                    aria-label={label}
                    className="home-search"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const keyword = query.trim();
                        navigate(
                            keyword
                                ? catalogSearch(keyword)
                                : "/courses#course-filters",
                        );
                    }}
                >
                    <Search size={18} aria-hidden />
                    <input
                        type="search"
                        maxLength={100}
                        aria-label={label}
                        placeholder={label + "…"}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    <button
                        type="submit"
                        className="home-button home-button-primary"
                    >
                        {english ? "Search" : "Tìm kiếm"}
                    </button>
                </form>
                <div className="home-shortcuts">
                    <span className="home-shortcut-label">
                        {english ? "Topics" : "Chủ đề"}
                    </span>
                    {shortcuts.map((skill) => (
                        <span key={skill.en} className="home-shortcut-tag">
                            {english ? skill.en : skill.vi}
                        </span>
                    ))}
                </div>
            </div>
        </section>
    );
}

export function HomeExplore({ english }: { english: boolean }) {
    const paths = [
        {
            icon: CalendarDays,
            to: "/instructors",
            title: english ? "Book a 1:1 lesson" : "Đặt lịch học 1:1",
            detail: english
                ? "Choose an instructor and a time"
                : "Chọn giảng viên và khung giờ phù hợp",
        },
        {
            icon: Target,
            to: "/skill-match#skill-assessment",
            title: english ? "Personalised study plan" : "Lộ trình học cá nhân",
            detail: english
                ? "Start with a skills assessment"
                : "Bắt đầu từ đánh giá năng lực",
        },
        {
            icon: BookOpen,
            to: "/courses#course-filters",
            title: english ? "Learn at your own pace" : "Học theo nhịp của bạn",
            detail: english
                ? "Explore courses by level"
                : "Khám phá khóa học theo trình độ",
        },
        {
            icon: Users,
            to: "/instructors",
            title: english ? "Verified instructors" : "Giảng viên xác thực",
            detail: english
                ? "Browse teaching profiles"
                : "Xem hồ sơ và chuyên môn giảng dạy",
        },
    ];

    return (
        <>
            <nav
                className="home-paths"
                aria-label={english ? "Learning options" : "Các hình thức học"}
            >
                {paths.map(({ icon: Icon, to, title, detail }) => (
                    <Link key={title} to={to} className="home-path">
                        <Icon size={23} aria-hidden />
                        <span>
                            <strong>{title}</strong>
                            <small>{detail}</small>
                        </span>
                    </Link>
                ))}
            </nav>
            <section
                className="home-section"
                aria-labelledby="home-skills-title"
            >
                <div className="home-section-heading">
                    <h2 id="home-skills-title">
                        {english
                            ? "Skills and study goals"
                            : "Kỹ năng và mục tiêu học tập"}
                    </h2>
                    <Link
                        className="home-text-link"
                        to="/courses#course-filters"
                    >
                        {english ? "Browse courses" : "Xem khóa học"}{" "}
                        <ArrowRight size={15} aria-hidden />
                    </Link>
                </div>
                <ul className="home-skills">
                    {skills.map(({ icon: Icon, vi, en }) => (
                        <li key={en}>
                            <Icon size={23} aria-hidden />
                            {english ? en : vi}
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
