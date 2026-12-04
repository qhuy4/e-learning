import { useEffect, type ReactNode } from "react";
import { CalendarDays, FileText, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "react-router";
import { InfoCallout, InfoHero, InfoLink } from "./InfoPage";

type PolicySection = { id: string; title: string; content: ReactNode };
const updated = { dateTime: "2026-12-03", label: "03/12/2026" };

function PolicyPage({
    variant,
    title,
    description,
    sections,
    related,
}: {
    variant: "terms" | "privacy";
    title: string;
    description: string;
    sections: PolicySection[];
    related: { to: string; label: string };
}) {
    const { hash } = useLocation();

    useEffect(() => {
        const section = sections.find(({ id }) => hash === "#" + id);
        if (section) document.getElementById(section.id)?.scrollIntoView();
    }, [hash, sections]);

    return (
        <div className="support-page client-page client-page-wide">
            <InfoHero
                variant={variant}
                category="Chính sách PiEMind"
                title={title}
                description={description}
            >
                <p className="support-policy-date">
                    <CalendarDays className="size-4" aria-hidden />
                    Cập nhật ngày{" "}
                    <time
                        dateTime={updated.dateTime}
                        className="font-bold text-foreground"
                    >
                        {updated.label}
                    </time>
                </p>
            </InfoHero>
            <div className="support-policy-layout">
                <aside className="support-policy-sidebar">
                    <nav
                        aria-label={"Mục lục " + title.toLocaleLowerCase("vi")}
                    >
                        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
                            <FileText className="size-4" aria-hidden /> Mục lục
                        </h2>
                        <ol className="grid gap-1">
                            {sections.map(({ id, title }, index) => (
                                <li key={id}>
                                    <a
                                        href={"#" + id}
                                        className="support-policy-index-link"
                                        aria-current={
                                            hash === "#" + id
                                                ? "location"
                                                : undefined
                                        }
                                    >
                                        <span
                                            className="support-policy-index-number"
                                            aria-hidden
                                        >
                                            {index + 1}.
                                        </span>
                                        {title}
                                    </a>
                                </li>
                            ))}
                        </ol>
                    </nav>
                    <div className="support-policy-related">
                        <InfoLink to={related.to}>{related.label}</InfoLink>
                    </div>
                </aside>
                <article className="support-policy-document">
                    {sections.map(({ id, title, content }, index) => (
                        <section
                            key={id}
                            id={id}
                            tabIndex={-1}
                            aria-labelledby={id + "-heading"}
                            className="support-policy-section"
                        >
                            <h2 id={id + "-heading"}>
                                <span
                                    className="support-policy-section-number"
                                    aria-hidden
                                >
                                    {index + 1}.
                                </span>
                                {title}
                            </h2>
                            <div className="support-policy-copy">{content}</div>
                        </section>
                    ))}
                </article>
            </div>
            <InfoCallout
                title="Bạn cần hỏi thêm về nội dung này?"
                description="Liên hệ PiEMind để được hướng dẫn về tài khoản, giao dịch hoặc yêu cầu liên quan đến dữ liệu cá nhân."
                action="Liên hệ hỗ trợ"
                to="/contact"
                icon={ShieldCheck}
            />
        </div>
    );
}

const terms: PolicySection[] = [
    {
        id: "pham-vi",
        title: "Phạm vi sử dụng",
        content: (
            <p>
                Điều khoản này áp dụng cho việc mở tài khoản, tham gia khóa học,
                trao đổi nội dung, đặt lịch với giảng viên và thực hiện giao
                dịch trên PiEMind.
            </p>
        ),
    },
    {
        id: "tai-khoan",
        title: "Tài khoản và quyền truy cập",
        content: (
            <>
                <p>
                    Đăng ký bằng địa chỉ email bạn có quyền quản lý. Bạn cần bảo
                    vệ mật khẩu và liên kết xác thực, đồng thời đăng xuất sau
                    khi dùng thiết bị dùng chung.
                </p>
                <p>
                    Nếu phát hiện hoạt động bất thường, hãy{" "}
                    <Link to="/student/forgot-password">đặt lại mật khẩu</Link>{" "}
                    và báo cho PiEMind qua trang Liên hệ.
                </p>
            </>
        ),
    },
    {
        id: "hoc-tap",
        title: "Khóa học và quyền sử dụng nội dung",
        content: (
            <>
                <p>
                    Xem chương trình, học phí và thông tin giảng viên trên trang
                    khóa học trước khi ghi danh. Bài học xem thử được hiển thị
                    khi khóa học có mở quyền xem.
                </p>
                <p>
                    Chỉ sử dụng bài giảng và tài liệu cho mục đích học tập cá
                    nhân. Việc sao chép, đăng lại hoặc phân phối nội dung cần
                    được chủ thể có quyền cho phép.
                </p>
            </>
        ),
    },
    {
        id: "cong-dong",
        title: "Thảo luận và ứng xử",
        content: (
            <p>
                Trao đổi đúng chủ đề, tôn trọng người khác và bảo vệ thông tin
                cá nhân khi bình luận hoặc đánh giá. Tránh nội dung quấy rối,
                quảng cáo rác, liên kết gây hại hoặc thông tin xâm phạm quyền
                của người khác.
            </p>
        ),
    },
    {
        id: "lich-hen",
        title: "Lịch hẹn và thanh toán",
        content: (
            <ul>
                <li>
                    Kiểm tra khóa học hoặc giảng viên, khung giờ và tổng số tiền
                    trước khi thanh toán.
                </li>
                <li>
                    Theo dõi kết quả trong tài khoản. Nếu giao dịch đang chờ xác
                    nhận, kiểm tra lại trạng thái trước khi thử thanh toán lần
                    nữa.
                </li>
                <li>
                    Khi đề nghị kiểm tra giao dịch, hủy lịch hoặc hoàn tiền, hãy
                    gửi mã đơn hàng hoặc mã lịch hẹn và thời điểm phát sinh để
                    PiEMind đối chiếu trường hợp cụ thể.
                </li>
            </ul>
        ),
    },
    {
        id: "ho-tro",
        title: "Hỗ trợ và phản hồi",
        content: (
            <p>
                Nếu có vấn đề về nội dung, quyền truy cập hoặc giao dịch, hãy
                gửi mô tả qua <Link to="/contact">trang Liên hệ</Link>. Thông
                tin về cách xử lý dữ liệu được trình bày trong{" "}
                <Link to="/privacy">Chính sách bảo mật</Link>.
            </p>
        ),
    },
];

const privacy: PolicySection[] = [
    {
        id: "du-lieu",
        title: "Thông tin được thu thập",
        content: (
            <ul>
                <li>
                    <strong>Tài khoản và hồ sơ.</strong> Tên, địa chỉ email và
                    thông tin hồ sơ bạn cung cấp khi đăng ký hoặc cập nhật tài
                    khoản.
                </li>
                <li>
                    <strong>Hoạt động học tập.</strong> Khóa học đã ghi danh,
                    tiến độ bài học, câu trả lời quiz, thảo luận và đánh giá bạn
                    gửi.
                </li>
                <li>
                    <strong>Lịch hẹn và giao dịch.</strong> Thông tin đặt lịch,
                    mã đơn, số tiền và trạng thái thanh toán tương ứng với giao
                    dịch của bạn.
                </li>
                <li>
                    <strong>Trao đổi hỗ trợ.</strong> Thông tin bạn chủ động gửi
                    để PiEMind xử lý yêu cầu.
                </li>
            </ul>
        ),
    },
    {
        id: "muc-dich",
        title: "Mục đích sử dụng dữ liệu",
        content: (
            <p>
                PiEMind sử dụng dữ liệu để xác thực tài khoản, cung cấp nội dung
                học, lưu tiến độ, quản lý ghi danh và lịch hẹn, xác minh giao
                dịch và phản hồi yêu cầu hỗ trợ.
            </p>
        ),
    },
    {
        id: "dich-vu",
        title: "Cookie và dịch vụ kết nối",
        content: (
            <>
                <p>
                    Cookie phiên được dùng để duy trì đăng nhập. Trình duyệt có
                    thể ghi nhớ tùy chọn giao diện như ngôn ngữ.
                </p>
                <p>
                    Khi chọn VNPay, bạn nhập thông tin thanh toán trên cổng
                    VNPay. PiEMind dùng thông tin giao dịch được trả về để cập
                    nhật đơn hàng hoặc lịch hẹn. Một số ảnh và tệp học tập được
                    phục vụ từ hệ thống lưu trữ kết nối với PiEMind.
                </p>
            </>
        ),
    },
    {
        id: "bao-ve",
        title: "Bảo vệ tài khoản và dữ liệu",
        content: (
            <>
                <p>
                    PiEMind sử dụng phiên đăng nhập và phân quyền để kiểm soát
                    truy cập. Một số nội dung bạn chủ động chia sẻ, như nhận xét
                    hoặc hồ sơ giảng viên công khai, có thể hiển thị cho người
                    dùng khác theo phạm vi của tính năng.
                </p>
                <p>
                    Khi cần hỗ trợ, giữ riêng mật khẩu, mã OTP và thông tin thẻ.
                    Kiểm tra tên miền trước khi nhập thông tin tài khoản hoặc
                    thanh toán.
                </p>
            </>
        ),
    },
    {
        id: "yeu-cau",
        title: "Xem, cập nhật và gửi yêu cầu",
        content: (
            <>
                <p>
                    Bạn có thể xem và cập nhật các trường được hỗ trợ trong{" "}
                    <Link to="/profile">hồ sơ cá nhân</Link>. Nếu cần yêu cầu
                    liên quan đến dữ liệu cá nhân, hãy{" "}
                    <Link to="/contact">liên hệ PiEMind</Link> từ email đã đăng
                    ký và mô tả thông tin cần xử lý.
                </p>
                <p>
                    Tham khảo{" "}
                    <a
                        href="https://vanban.chinhphu.vn/?docid=214590&pageid=27160"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Luật Bảo vệ dữ liệu cá nhân trên Cổng Thông tin điện tử
                        Chính phủ
                    </a>
                    .
                </p>
            </>
        ),
    },
];

export function TermsPage() {
    return (
        <PolicyPage
            variant="terms"
            title="Điều khoản sử dụng"
            description="Các quy tắc khi sử dụng tài khoản, khóa học, lịch hẹn và nội dung trên PiEMind."
            sections={terms}
            related={{ to: "/privacy", label: "Xem Chính sách bảo mật" }}
        />
    );
}

export function PrivacyPage() {
    return (
        <PolicyPage
            variant="privacy"
            title="Chính sách bảo mật"
            description="Tìm hiểu PiEMind sử dụng thông tin nào để vận hành nền tảng và cách gửi yêu cầu liên quan đến dữ liệu cá nhân."
            sections={privacy}
            related={{ to: "/terms", label: "Xem Điều khoản sử dụng" }}
        />
    );
}
