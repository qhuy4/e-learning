import { useRef, useState, type FormEvent } from "react";
import { CircleHelp, Mail, Send, ShieldCheck } from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Label } from "@fe/components/ui/label";
import { Textarea } from "@fe/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@fe/components/ui/select";
import { InfoHero, InfoLink } from "./InfoPage";
import { supportEmail, supportMail } from "./support-contact";

const topics = [
    "Tài khoản",
    "Khóa học",
    "Lịch học 1:1",
    "Thanh toán",
    "Góp ý và chủ đề khác",
];
const messageLimit = 800;
const fields = ["name", "email", "topic", "message"] as const;
type Field = (typeof fields)[number];
type Errors = Partial<Record<Field, string>>;

function ContactForm() {
    const [errors, setErrors] = useState<Errors>({});
    const [openedDraft, setOpenedDraft] = useState(false);
    const [messageLength, setMessageLength] = useState(0);
    const [topic, setTopic] = useState("");
    const topicTrigger = useRef<HTMLButtonElement>(null);

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const read = (field: Field) => String(data.get(field) ?? "").trim();
        const name = read("name");
        const email = read("email");
        const message = read("message");
        const emailInput = form.elements.namedItem("email") as HTMLInputElement;
        const nextErrors: Errors = {};
        if (!name) nextErrors.name = "Vui lòng nhập họ và tên.";
        if (!email || !emailInput.validity.valid)
            nextErrors.email = "Vui lòng nhập email hợp lệ.";
        if (!topics.includes(topic))
            nextErrors.topic = "Vui lòng chọn chủ đề hỗ trợ.";
        if (message.length < 10)
            nextErrors.message = "Mô tả vấn đề bằng ít nhất 10 ký tự.";
        if (message.length > messageLimit)
            nextErrors.message = "Nội dung vượt quá 800 ký tự.";
        setErrors(nextErrors);
        const firstError = fields.find((field) => nextErrors[field]);
        if (firstError) {
            if (firstError === "topic") topicTrigger.current?.focus();
            else
                (
                    form.elements.namedItem(firstError) as HTMLElement | null
                )?.focus();
            return;
        }
        setOpenedDraft(true);
        const body = [
            "Họ và tên: " + name,
            "Email phản hồi: " + email,
            "",
            message,
        ].join("\r\n");
        window.location.href = supportMail("PiEMind · " + topic, body);
    }

    function fieldProps(field: Field) {
        return {
            id: "contact-" + field,
            name: field,
            required: true,
            "aria-invalid": Boolean(errors[field]),
            "aria-describedby": errors[field]
                ? "contact-error-" + field
                : field === "message"
                  ? "contact-message-hint"
                  : undefined,
        };
    }

    function errorText(field: Field) {
        return (
            errors[field] && (
                <p
                    id={"contact-error-" + field}
                    role="alert"
                    className="text-sm text-destructive"
                >
                    {errors[field]}
                </p>
            )
        );
    }

    return (
        <section
            className="support-contact-form"
            aria-labelledby="contact-form-heading"
        >
            <h2 id="contact-form-heading" className="support-section-heading">
                Soạn yêu cầu hỗ trợ
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Điền đầy đủ thông tin bên dưới. PiEMind dùng email bạn cung cấp
                để phản hồi.
            </p>
            <form
                noValidate
                onSubmit={onSubmit}
                onChange={() => setOpenedDraft(false)}
                className="mt-6 grid gap-5"
            >
                <div className="grid gap-5 sm:grid-cols-2">
                    <div className="grid content-start gap-2">
                        <Label htmlFor="contact-name">Họ và tên</Label>
                        <Input
                            {...fieldProps("name")}
                            maxLength={80}
                            autoComplete="name"
                            className="support-contact-field"
                            placeholder="Nhập họ và tên"
                        />
                        {errorText("name")}
                    </div>
                    <div className="grid content-start gap-2">
                        <Label htmlFor="contact-email">Email phản hồi</Label>
                        <Input
                            {...fieldProps("email")}
                            type="email"
                            maxLength={254}
                            autoComplete="email"
                            className="support-contact-field"
                            placeholder="Email của bạn"
                        />
                        {errorText("email")}
                    </div>
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="contact-topic">Chủ đề</Label>
                    <Select
                        value={topic || null}
                        onValueChange={(value) => {
                            setTopic(value);
                            setOpenedDraft(false);
                        }}
                    >
                        <SelectTrigger
                            ref={topicTrigger}
                            id="contact-topic"
                            aria-required
                            aria-invalid={Boolean(errors.topic)}
                            aria-describedby={
                                errors.topic ? "contact-error-topic" : undefined
                            }
                            className="support-contact-field w-full"
                        >
                            <SelectValue placeholder="Chọn chủ đề hỗ trợ" />
                        </SelectTrigger>
                        <SelectContent
                            alignItemWithTrigger={false}
                            className="support-select-options p-1"
                        >
                            {topics.map((topic) => (
                                <SelectItem
                                    key={topic}
                                    value={topic}
                                    className="px-3 py-2"
                                >
                                    {topic}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errorText("topic")}
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="contact-message">Nội dung</Label>
                    <Textarea
                        {...fieldProps("message")}
                        maxLength={messageLimit}
                        rows={5}
                        placeholder="Mô tả vấn đề, các bước đã thực hiện và mã đơn hàng hoặc lịch hẹn nếu có."
                        className="support-contact-field support-contact-message"
                        onChange={(event) =>
                            setMessageLength(event.currentTarget.value.length)
                        }
                    />
                    <p
                        id="contact-message-hint"
                        className="text-right text-xs text-muted-foreground"
                    >
                        {messageLength}/{messageLimit} ký tự
                    </p>
                    {errorText("message")}
                </div>
                <div className="border-t pt-5">
                    <Button
                        type="submit"
                        size="lg"
                        className="support-primary w-full sm:w-fit"
                    >
                        <Send aria-hidden /> Mở bản nháp email
                    </Button>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        Kiểm tra nội dung và bấm gửi trong ứng dụng email của
                        bạn. Bạn có thể đính kèm ảnh ở đó.
                    </p>
                    {openedDraft && (
                        <p role="status" className="mt-3 text-sm font-semibold">
                            Nếu bản nháp chưa mở, hãy sao chép nội dung và gửi
                            đến {supportEmail}.
                        </p>
                    )}
                </div>
            </form>
        </section>
    );
}

export function ContactPage() {
    return (
        <div className="support-page client-page client-page-wide">
            <InfoHero
                variant="contact"
                category="Hỗ trợ PiEMind"
                title="Liên hệ với chúng tôi"
                description="Gửi yêu cầu khi bạn cần trợ giúp về tài khoản, khóa học, lịch hẹn hoặc thanh toán."
            />
            <div className="support-contact-layout">
                <aside
                    aria-label="Kênh hỗ trợ"
                    className="support-contact-channels"
                >
                    <section>
                        <Mail
                            className="mb-2 size-5 text-[var(--support-accent)]"
                            aria-hidden
                        />
                        <h2 className="text-lg font-extrabold">Email hỗ trợ</h2>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            Dùng email nếu cần gửi thêm ảnh chụp hoặc tài liệu.
                        </p>
                        <a
                            href={supportMail("Hỗ trợ PiEMind")}
                            className="support-text-link mt-2 break-all"
                        >
                            {supportEmail}
                        </a>
                    </section>
                    <section>
                        <CircleHelp
                            className="mb-2 size-5 text-[var(--support-accent)]"
                            aria-hidden
                        />
                        <h2 className="text-lg font-extrabold">
                            Trung tâm trợ giúp
                        </h2>
                        <p className="my-2 text-sm leading-relaxed text-muted-foreground">
                            Xem hướng dẫn cho các tình huống thường gặp khi sử
                            dụng PiEMind.
                        </p>
                        <InfoLink to="/help">Xem hướng dẫn</InfoLink>
                    </section>
                    <div className="support-contact-tip">
                        <ShieldCheck
                            className="size-5 shrink-0 text-m3-on-surface"
                            aria-hidden
                        />
                        <p>
                            Giữ riêng mật khẩu, mã OTP và thông tin thẻ khi gửi
                            yêu cầu hỗ trợ.
                        </p>
                    </div>
                </aside>
                <ContactForm />
            </div>
        </div>
    );
}
