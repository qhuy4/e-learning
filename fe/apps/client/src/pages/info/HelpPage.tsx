import { useRef, useState } from "react";
import {
    BookOpen,
    CalendarDays,
    LifeBuoy,
    ReceiptText,
    Search,
    UserRound,
    X,
    type LucideIcon,
} from "lucide-react";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@fe/components/ui/accordion";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { InfoCallout, InfoHero, InfoLink } from "./InfoPage";

type Question = {
    title: string;
    answer: string;
    link?: { to: string; label: string };
};

const topics: {
    id: string;
    title: string;
    description: string;
    icon: LucideIcon;
    questions: Question[];
}[] = [
    {
        id: "account",
        title: "Tài khoản",
        description: "Đăng nhập, xác thực và mật khẩu",
        icon: UserRound,
        questions: [
            {
                title: "Tôi chưa nhận được email xác thực thì làm sao?",
                answer: "Kiểm tra thư rác và địa chỉ email đã dùng để đăng ký. Nếu vẫn chưa thấy thư, hãy yêu cầu gửi lại liên kết và mở email mới nhất.",
                link: { to: "/student/verify-email", label: "Xác thực email" },
            },
            {
                title: "Tôi quên mật khẩu thì làm sao?",
                answer: "Nhập email của tài khoản để yêu cầu liên kết đặt lại mật khẩu. Mở liên kết trong email, đặt mật khẩu mới rồi đăng nhập lại.",
                link: {
                    to: "/student/forgot-password",
                    label: "Đặt lại mật khẩu",
                },
            },
        ],
    },
    {
        id: "learning",
        title: "Khóa học",
        description: "Bài học, quiz và tiến độ",
        icon: BookOpen,
        questions: [
            {
                title: "Tôi tìm khóa học đã ghi danh ở đâu?",
                answer: "Đăng nhập bằng tài khoản đã ghi danh và mở Khóa học của tôi. Chọn khóa học để xem các bài và tiếp tục học.",
                link: { to: "/my-courses", label: "Mở khóa học của tôi" },
            },
            {
                title: "Tôi có thể xem trước nội dung khóa học không?",
                answer: "Trang chi tiết khóa học hiển thị chương trình, học phí và thông tin giảng viên. Bạn có thể mở bài được đánh dấu xem thử nếu khóa học có bật tính năng này.",
                link: { to: "/courses", label: "Tìm khóa học" },
            },
            {
                title: "Tôi có được làm lại quiz trong bài học không?",
                answer: "Số lượt làm phụ thuộc vào thiết lập của giảng viên. Xem giới hạn lượt làm và thời gian trên màn hình quiz trước khi bắt đầu.",
            },
        ],
    },
    {
        id: "booking",
        title: "Lịch học 1:1",
        description: "Đặt lịch và theo dõi lịch hẹn",
        icon: CalendarDays,
        questions: [
            {
                title: "Làm cách nào để đặt lịch học với giảng viên?",
                answer: "Mở hồ sơ giảng viên, chọn một khung giờ còn trống và kiểm tra thông tin buổi học trước khi xác nhận. Theo dõi trạng thái trong Lịch hẹn của tôi.",
                link: { to: "/instructors", label: "Tìm giảng viên" },
            },
            {
                title: "Tôi xem trạng thái lịch học 1:1 ở đâu?",
                answer: "Mở Lịch hẹn của tôi và chọn buổi học cần xem. Khi lịch đã được xác nhận, hãy kiểm tra giờ học và thông tin tham gia được hiển thị trong chi tiết lịch hẹn.",
                link: { to: "/my-bookings", label: "Xem lịch hẹn của tôi" },
            },
        ],
    },
    {
        id: "payment",
        title: "Thanh toán",
        description: "Giao dịch và yêu cầu hỗ trợ",
        icon: ReceiptText,
        questions: [
            {
                title: "VNPay báo thành công nhưng hệ thống còn chờ xác nhận?",
                answer: "Kiểm tra trang kết quả hoặc lịch sử trong tài khoản. Trong lúc giao dịch đang chờ xác nhận, tránh thanh toán lại. Nếu trạng thái vẫn chưa cập nhật, hãy liên hệ hỗ trợ kèm mã đơn hoặc mã lịch hẹn, số tiền và thời điểm thanh toán.",
                link: { to: "/contact", label: "Báo vấn đề thanh toán" },
            },
            {
                title: "Tôi cần gửi thông tin gì khi báo lỗi?",
                answer: "Gửi email tài khoản, đường dẫn trang gặp lỗi, thời điểm và các bước vừa thực hiện. Nếu gửi ảnh chụp, hãy che mật khẩu, mã OTP và thông tin thẻ.",
                link: { to: "/contact", label: "Liên hệ hỗ trợ" },
            },
        ],
    },
];

function normalizeSearch(text: string) {
    return text
        .toLocaleLowerCase("vi")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/đ/g, "d");
}

export function HelpPage() {
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState("");
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const tokens = normalizeSearch(query.trim()).split(/\s+/).filter(Boolean);
    const matchingQuestions = topics.flatMap((topic) =>
        topic.questions.filter((question) => {
            if (category && topic.id !== category) return false;
            const searchable = normalizeSearch(
                [
                    topic.title,
                    topic.description,
                    question.title,
                    question.answer,
                ].join(" "),
            );
            return tokens.every((token) => searchable.includes(token));
        }),
    );
    const hasFilters = Boolean(tokens.length || category);

    return (
        <div className="support-page client-page client-page-wide">
            <InfoHero
                variant="help"
                category="Hỗ trợ PiEMind"
                title="Trung tâm trợ giúp"
                description="Tìm hướng dẫn về tài khoản, khóa học, lịch hẹn và thanh toán trên PiEMind."
            >
                <form
                    role="search"
                    aria-label="Tìm hướng dẫn hỗ trợ"
                    className="support-search"
                    onSubmit={(event) => {
                        event.preventDefault();
                        resultsHeading.current?.focus();
                    }}
                >
                    <Search
                        className="support-search-icon size-5"
                        aria-hidden
                    />
                    <Input
                        ref={searchInput}
                        type="search"
                        aria-label="Tìm câu hỏi hỗ trợ"
                        aria-controls="help-results"
                        className="support-search-input"
                        placeholder="Ví dụ: quên mật khẩu"
                        value={query}
                        onChange={(event) =>
                            setQuery(event.currentTarget.value)
                        }
                    />
                    {query && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Xóa nội dung tìm kiếm"
                            className="support-search-clear"
                            onClick={() => {
                                setQuery("");
                                searchInput.current?.focus();
                            }}
                        >
                            <X aria-hidden />
                        </Button>
                    )}
                    <Button
                        type="submit"
                        className="support-search-submit support-primary"
                    >
                        Tìm
                    </Button>
                </form>
            </InfoHero>
            <div className="support-section-stack">
                <section aria-labelledby="help-topics">
                    <h2 id="help-topics" className="support-section-heading">
                        Chủ đề hỗ trợ
                    </h2>
                    <div className="support-topic-grid">
                        {topics.map(
                            ({ id, title, description, icon: Icon }) => (
                                <button
                                    key={id}
                                    type="button"
                                    aria-pressed={category === id}
                                    aria-controls="help-results"
                                    onClick={() =>
                                        setCategory(category === id ? "" : id)
                                    }
                                    className="support-topic"
                                >
                                    <span className="support-topic-icon size-9">
                                        <Icon
                                            className="size-4.5"
                                            aria-hidden
                                        />
                                    </span>
                                    <span>
                                        <span className="block font-bold">
                                            {title}
                                        </span>
                                        <span className="mt-1 block text-sm leading-snug text-muted-foreground">
                                            {description}
                                        </span>
                                    </span>
                                </button>
                            ),
                        )}
                    </div>
                </section>
                <section
                    id="help-results"
                    aria-labelledby="help-faq"
                    className="support-faq"
                >
                    <div>
                        <h2
                            id="help-faq"
                            ref={resultsHeading}
                            tabIndex={-1}
                            className="support-section-heading scroll-mt-28 rounded-sm"
                        >
                            Câu hỏi thường gặp
                        </h2>
                        {hasFilters && (
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                                <p
                                    aria-live="polite"
                                    className="text-muted-foreground"
                                >
                                    {matchingQuestions.length} câu hỏi phù hợp
                                </p>
                                <Button
                                    variant="link"
                                    size="sm"
                                    onClick={() => {
                                        setQuery("");
                                        setCategory("");
                                    }}
                                >
                                    Xóa bộ lọc
                                </Button>
                            </div>
                        )}
                    </div>
                    {matchingQuestions.length ? (
                        <Accordion className="support-faq-list">
                            {matchingQuestions.map(
                                ({ title, answer, link }) => (
                                    <AccordionItem key={title} value={title}>
                                        <AccordionTrigger className="items-center gap-4 py-4 text-base font-semibold">
                                            {title}
                                        </AccordionTrigger>
                                        <AccordionContent className="pr-5 pb-4 text-sm leading-relaxed text-muted-foreground">
                                            <p>{answer}</p>
                                            {link && (
                                                <InfoLink to={link.to}>
                                                    {link.label}
                                                </InfoLink>
                                            )}
                                        </AccordionContent>
                                    </AccordionItem>
                                ),
                            )}
                        </Accordion>
                    ) : (
                        <p className="border-y py-5 text-muted-foreground">
                            Chưa tìm thấy câu hỏi phù hợp. Thử từ khóa ngắn hơn
                            hoặc chọn chủ đề khác.
                        </p>
                    )}
                </section>
                <InfoCallout
                    title="Bạn vẫn cần trợ giúp?"
                    description="Gửi mô tả vấn đề và thông tin liên quan để đội ngũ PiEMind có thể kiểm tra."
                    action="Liên hệ hỗ trợ"
                    to="/contact"
                    icon={LifeBuoy}
                />
            </div>
        </div>
    );
}
