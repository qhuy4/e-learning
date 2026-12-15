import { useState } from "react";
import { Link } from "react-router";
import {
    ArrowLeft,
    ArrowRight,
    BookOpen,
    ChevronRight,
    Newspaper,
    Quote,
    Star,
} from "lucide-react";
import { safeWebUrl, type PostSummary } from "@fe/components/blog/model";
import type { CatalogCourse } from "@/features/courses/components/Catalog/types";
import type { HomeReview } from "../home-data";

function ImageTile({
    source,
    type = "course",
}: {
    source: string | null;
    type?: "course" | "post";
}) {
    const uri = safeWebUrl(source);
    const Icon = type === "course" ? BookOpen : Newspaper;
    return (
        <span className="home-image-tile" aria-hidden>
            <Icon size={26} strokeWidth={1.65} />
            {uri && (
                <img
                    src={uri}
                    alt=""
                    loading="lazy"
                    onError={(event) => {
                        event.currentTarget.hidden = true;
                    }}
                />
            )}
        </span>
    );
}

export function HomeCourses({
    english,
    courses,
    loading,
    error,
    onRetry,
}: {
    english: boolean;
    courses: CatalogCourse[];
    loading: boolean;
    error: boolean;
    onRetry: () => void;
}) {
    const levels = english
        ? ["Foundation", "Intermediate", "Advanced"]
        : ["Cơ bản", "Trung cấp", "Nâng cao"];
    const cost = new Intl.NumberFormat(english ? "en-VN" : "vi-VN", {
        style: "currency",
        currency: "VND",
    });
    return (
        <section className="home-section" aria-labelledby="home-courses-title">
            <div className="home-section-heading">
                <div>
                    <h2 id="home-courses-title">
                        {english ? "Featured courses" : "Khóa học nổi bật"}
                    </h2>
                    <p>
                        {english
                            ? "Explore courses across levels and learning goals."
                            : "Khám phá các khóa học phù hợp với trình độ và mục tiêu của bạn."}
                    </p>
                </div>
                <Link className="home-text-link" to="/courses#course-filters">
                    {english ? "Browse all courses" : "Xem tất cả khóa học"}{" "}
                    <ArrowRight size={15} aria-hidden />
                </Link>
            </div>
            {loading ? (
                <div
                    className="home-course-grid"
                    aria-label={
                        english ? "Loading courses" : "Đang tải khóa học"
                    }
                    aria-busy="true"
                >
                    {Array.from({ length: 4 }, (_, index) => (
                        <div key={index} className="home-skeleton h-56" />
                    ))}
                </div>
            ) : courses.length ? (
                <div className="home-course-grid">
                    {courses.map((course) => (
                        <Link
                            key={course.id}
                            to={`/courses/${encodeURIComponent(course.slug)}`}
                            className="home-course-card"
                        >
                            <div className="home-course-media">
                                <ImageTile source={course.thumbnail} />
                                {levels[course.level - 1] && (
                                    <span className="home-course-level">
                                        {levels[course.level - 1]}
                                    </span>
                                )}
                            </div>
                            <div className="home-course-body">
                                <h3>{course.title}</h3>
                                {course.instructorName && (
                                    <p>{course.instructorName}</p>
                                )}
                                <div className="home-course-meta">
                                    {course.reviewCount > 0 ? (
                                        <span className="home-rating">
                                            <Star
                                                size={15}
                                                fill="currentColor"
                                                aria-hidden
                                            />{" "}
                                            <strong>
                                                {Number(
                                                    course.avgRating,
                                                ).toLocaleString(
                                                    english ? "en" : "vi",
                                                    {
                                                        maximumFractionDigits: 1,
                                                    },
                                                )}
                                            </strong>{" "}
                                            <span>({course.reviewCount})</span>
                                        </span>
                                    ) : (
                                        <span>
                                            {english
                                                ? "No reviews yet"
                                                : "Chưa có đánh giá"}
                                        </span>
                                    )}
                                    <strong className="home-price">
                                        {course.price === 0
                                            ? english
                                                ? "Free"
                                                : "Miễn phí"
                                            : cost.format(course.price)}
                                    </strong>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            ) : (
                <div className="home-empty">
                    {error
                        ? english
                            ? "Could not load courses."
                            : "Chưa tải được khóa học."
                        : english
                          ? "No published courses yet."
                          : "Chưa có khóa học công khai."}
                    {error && (
                        <button
                            type="button"
                            className="home-text-link"
                            onClick={onRetry}
                        >
                            {english ? "Try again" : "Thử lại"}
                        </button>
                    )}
                </div>
            )}
        </section>
    );
}

function HomeReviews({
    english,
    reviews,
    loading,
}: {
    english: boolean;
    reviews: HomeReview[];
    loading: boolean;
}) {
    const [selected, setSelected] = useState(0);
    const size = reviews.length;
    const active = size ? selected % size : 0;
    const review = reviews[active];
    function move(offset: number) {
        setSelected((previous) => (previous + offset + size) % size);
    }
    const name =
        review?.reviewerName ||
        (english ? "PiEMind learner" : "Học viên PiEMind");
    const avatar = name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part.charAt(0))
        .join("");

    return (
        <section className="home-section" aria-labelledby="home-reviews-title">
            <div className="home-section-heading">
                <h2 id="home-reviews-title">
                    {english
                        ? "What learners say"
                        : "Học viên nói gì về PiEMind?"}
                </h2>
                {size > 1 && (
                    <div className="home-review-controls">
                        <button
                            type="button"
                            aria-label={
                                english ? "Previous review" : "Đánh giá trước"
                            }
                            onClick={() => move(-1)}
                        >
                            <ArrowLeft size={15} aria-hidden />
                        </button>
                        <button
                            type="button"
                            aria-label={
                                english ? "Next review" : "Đánh giá tiếp theo"
                            }
                            onClick={() => move(1)}
                        >
                            <ArrowRight size={15} aria-hidden />
                        </button>
                    </div>
                )}
            </div>
            {loading ? (
                <div className="home-skeleton h-44" aria-busy="true" />
            ) : review ? (
                <>
                    <figure className="home-review" aria-live="polite">
                        <div className="home-review-quote">
                            <Quote size={24} fill="currentColor" aria-hidden />
                            <blockquote>{review.comment}</blockquote>
                        </div>
                        <figcaption className="home-review-credit">
                            <span className="home-review-avatar" aria-hidden>
                                {avatar}
                            </span>
                            <span className="min-w-0">
                                <strong>{name}</strong>
                                <Link
                                    to={`/courses/${encodeURIComponent(review.courseSlug)}`}
                                >
                                    {review.courseTitle}
                                    <ChevronRight size={13} aria-hidden />
                                </Link>
                            </span>
                            <span
                                className="home-rating home-review-rating"
                                aria-label={
                                    english
                                        ? `${review.rating} out of 5`
                                        : `${review.rating} trên 5 sao`
                                }
                            >
                                <Star
                                    size={16}
                                    fill="currentColor"
                                    aria-hidden
                                />
                                <strong>{review.rating}/5</strong>
                            </span>
                        </figcaption>
                    </figure>
                    {size > 1 && (
                        <div className="home-review-dots">
                            {reviews.map(({ id }, index) => (
                                <button
                                    key={id}
                                    type="button"
                                    aria-label={
                                        english
                                            ? `Review ${index + 1}`
                                            : `Đánh giá ${index + 1}`
                                    }
                                    aria-pressed={index === active}
                                    onClick={() => setSelected(index)}
                                />
                            ))}
                        </div>
                    )}
                </>
            ) : (
                <p className="home-empty">
                    {english
                        ? "No learner reviews to show yet."
                        : "Chưa có đánh giá học viên để hiển thị."}
                </p>
            )}
        </section>
    );
}

export function HomeCommunity({
    english,
    reviews,
    reviewing,
    posts,
    loadingPosts,
    postError,
    onRetry,
}: {
    english: boolean;
    reviews: HomeReview[];
    reviewing: boolean;
    posts: PostSummary[];
    loadingPosts: boolean;
    postError: boolean;
    onRetry: () => void;
}) {
    const date = new Intl.DateTimeFormat(english ? "en-GB" : "vi-VN", {
        dateStyle: "medium",
        timeZone: "Asia/Ho_Chi_Minh",
    });
    return (
        <div className="home-community">
            <HomeReviews
                english={english}
                reviews={reviews}
                loading={reviewing}
            />
            <section
                className="home-section"
                aria-labelledby="home-posts-title"
            >
                <div className="home-section-heading">
                    <h2 id="home-posts-title">
                        {english ? "Latest articles" : "Bài viết mới nhất"}
                    </h2>
                    <Link to="/blog#blog-articles" className="home-text-link">
                        {english ? "View all" : "Xem tất cả"}{" "}
                        <ArrowRight size={15} aria-hidden />
                    </Link>
                </div>
                {loadingPosts ? (
                    <div className="home-skeleton h-44" aria-busy="true" />
                ) : posts.length ? (
                    <ul className="home-articles">
                        {posts.map((post) => (
                            <li key={post.id}>
                                <Link
                                    to={`/blog/${encodeURIComponent(post.slug)}`}
                                >
                                    <ImageTile
                                        source={post.coverUrl}
                                        type="post"
                                    />
                                    <span className="min-w-0">
                                        <strong>{post.title}</strong>
                                        <span className="home-article-meta">
                                            {post.publishedAt && (
                                                <time
                                                    dateTime={post.publishedAt}
                                                >
                                                    {date.format(
                                                        new Date(
                                                            post.publishedAt,
                                                        ),
                                                    )}
                                                </time>
                                            )}
                                            {post.category?.name && (
                                                <span>
                                                    {post.category.name}
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                    <ChevronRight size={15} aria-hidden />
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="home-empty">
                        {postError
                            ? english
                                ? "Could not load articles."
                                : "Chưa tải được bài viết."
                            : english
                              ? "No published articles yet."
                              : "Chưa có bài viết công khai."}
                        {postError && (
                            <button
                                type="button"
                                className="home-text-link"
                                onClick={onRetry}
                            >
                                {english ? "Try again" : "Thử lại"}
                            </button>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}
