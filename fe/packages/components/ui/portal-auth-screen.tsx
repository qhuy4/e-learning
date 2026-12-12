import {
  useId,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@fe/lib/utils";
import mascot from "../assets/piemind-mascot.webp";
import { Button } from "./button";
import { Input } from "./input";
import "./portal-auth-screen.css";

export type PortalKind = "admin" | "instructor";

export interface PortalAuthHighlight {
  icon: LucideIcon;
  title: string;
  description: string;
}

type PortalCopy = {
  brandSub: string;
  kicker: string;
  title: ReactNode;
  copy: string;
  panelTitle: string;
  panelDescription: string;
  note: string;
};

const portalCopy: Record<PortalKind, PortalCopy> = {
  admin: {
    brandSub: "Trang quản trị",
    kicker: "Nền tảng học tiếng Anh",
    title: (
      <>
        <span className="portal-auth-title-line">Điều hành nền tảng</span>{" "}
        <span className="portal-auth-title-line">
          giảng dạy <strong>PiEMind</strong>
        </span>
      </>
    ),
    copy:
      "Theo dõi khóa học, đơn hàng, thanh toán và hoạt động giảng viên trên cùng một màn hình.",
    panelTitle: "Đăng nhập quản trị",
    panelDescription:
      "Sử dụng tài khoản quản trị viên PiEMind để truy cập hệ thống.",
    note: "Cổng nội bộ dành riêng cho quản trị viên.",
  },
  instructor: {
    brandSub: "Cổng giảng viên",
    kicker: "Dành cho giảng viên PiEMind",
    title: (
      <>
        <span className="portal-auth-title-line">Giảng dạy và đồng hành</span>{" "}
        <span className="portal-auth-title-line">
          cùng học viên <strong>PiEMind</strong>
        </span>
      </>
    ),
    copy:
      "Quản lý khóa học, soạn nội dung luyện tập, chạy buổi học 1:1 và theo dõi doanh thu của bạn.",
    panelTitle: "Đăng nhập giảng viên",
    panelDescription:
      "Sử dụng tài khoản giảng viên đã được PiEMind kích hoạt để bắt đầu.",
    note: "Tài khoản giảng viên được mở sau khi hồ sơ ứng tuyển được duyệt.",
  },
};

export function PortalAuthScreen({
  portal,
  highlights,
  theme,
  panelTitle,
  panelDescription,
  note,
  children,
  className,
}: {
  portal: PortalKind;
  highlights: PortalAuthHighlight[];
  theme?: { current: string; onToggle: () => void };
  /** Ghi đè tiêu đề/mô tả/chú thích của panel khi không phải màn hình đăng nhập. */
  panelTitle?: string;
  panelDescription?: ReactNode;
  note?: string;
  children: ReactNode;
  className?: string;
}) {
  const copy = portalCopy[portal];
  const ToggleIcon = theme?.current === "dark" ? Sun : Moon;

  return (
    <section className={cn("portal-auth", `portal-auth--${portal}`, className)}>
      {theme && (
        <button
          type="button"
          className="portal-auth-theme"
          onClick={theme.onToggle}
          aria-label={
            theme.current === "dark"
              ? "Chuyển sang giao diện sáng"
              : "Chuyển sang giao diện tối"
          }
        >
          <ToggleIcon size={17} aria-hidden />
        </button>
      )}

      <div className="portal-auth-inner">
        <aside className="portal-auth-rail">
          <span className="portal-auth-brand">
            <img
              src={mascot}
              alt=""
              width={34}
              height={34}
              className="portal-auth-brand-mark"
            />
            <span className="portal-auth-brand-name">
              PiEMind
              <span className="portal-auth-brand-sub">{copy.brandSub}</span>
            </span>
          </span>

          <p className="portal-auth-kicker">{copy.kicker}</p>
          <p className="portal-auth-title">{copy.title}</p>
          <p className="portal-auth-copy">{copy.copy}</p>

          <ul className="portal-auth-highlights">
            {highlights.map(({ icon: Icon, title, description }) => (
              <li key={title}>
                <span className="portal-auth-highlight-icon">
                  <Icon size={19} aria-hidden />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <div className="portal-auth-panel">
          <span className="portal-auth-panel-mark">
            <img src={mascot} alt="" width={52} height={52} />
          </span>
          <h1>{panelTitle ?? copy.panelTitle}</h1>
          <p className="portal-auth-description">
            {panelDescription ?? copy.panelDescription}
          </p>

          <div className="portal-auth-form">{children}</div>

          <p className="portal-auth-note">
            <LockKeyhole size={14} aria-hidden />
            {note ?? copy.note}
          </p>
        </div>
      </div>
    </section>
  );
}

export function PortalAuthField({
  label,
  password = false,
  icon: Icon,
  ...input
}: Omit<ComponentProps<typeof Input>, "id"> & {
  label: string;
  password?: boolean;
  icon?: LucideIcon;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const ToggleIcon = shown ? EyeOff : Eye;

  return (
    <div className="portal-auth-field">
      <label className="portal-auth-label" htmlFor={id}>
        {label}
      </label>
      <div className="portal-auth-input-wrap">
        {Icon && (
          <Icon className="portal-auth-input-icon" size={16} aria-hidden />
        )}
        <Input
          {...input}
          id={id}
          type={password ? (shown ? "text" : "password") : input.type}
          aria-invalid={input["aria-invalid"]}
          className={cn(
            "portal-auth-input",
            password && "portal-auth-input--password",
            Icon && "portal-auth-input--icon",
          )}
        />
        {password && (
          <button
            type="button"
            className="portal-auth-eye"
            aria-label={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-controls={id}
            onClick={() => setShown((value) => !value)}
          >
            <ToggleIcon size={16} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export function PortalAuthSubmit({
  busy,
  children,
}: {
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <Button
      type="submit"
      className="portal-auth-submit"
      disabled={busy}
      aria-busy={busy}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

export function PortalAuthAlert({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <p role="alert" className="portal-auth-alert">
      {children}
    </p>
  );
}

/** Ghi chú nhỏ dưới form (giải thích bảo mật, yêu cầu mật khẩu...). */
export function PortalAuthHint({ children }: { children: ReactNode }) {
  return <p className="portal-auth-hint">{children}</p>;
}

/** Trạng thái hoàn tất (đã gửi email / đã đổi mật khẩu) kèm nhóm nút hành động. */
export function PortalAuthDone({
  icon: Icon,
  title,
  copy,
  actions,
  children,
}: {
  icon: LucideIcon;
  title: string;
  copy: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="portal-auth-done">
      <span className="portal-auth-done-icon">
        <Icon size={26} aria-hidden />
      </span>
      <p className="portal-auth-done-title">{title}</p>
      <p className="portal-auth-done-copy">{copy}</p>
      {actions && <div className="portal-auth-done-actions">{actions}</div>}
      {children}
    </div>
  );
}
