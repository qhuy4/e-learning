import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
    BookOpen,
    ChevronDown,
    History,
    LogOut,
    Menu,
    Moon,
    Settings2,
    Sun,
    User,
    X,
} from "lucide-react";
import { Navigation } from "./Navigation";
import { SiteSearch } from "./SiteSearch";
import { useI18n } from "@/i18n/use-i18n";
import type { Language } from "@/i18n/translations";
import { useTheme } from "./use-theme";
import { NotificationsBell } from "@/features/notifications/components/NotificationsBell";
import {
    Popover,
    PopoverContent,
    PopoverTitle,
    PopoverTrigger,
} from "@fe/components/ui/popover";
import "./site-header.css";

interface HeaderProps {
    user?: {
        name: string;
        avatar?: string | null;
        avatar_url?: string | null;
    } | null;
    onLogout?: () => void;
}

const LangSwitch = () => {
    const { lang, setLang } = useI18n();
    const langs: { code: Language; label: string }[] = [
        { code: "en", label: "EN" },
        { code: "vi", label: "VI" },
    ];
    return (
        <div className="flex items-center rounded-full border border-border text-xs font-bold overflow-hidden">
            {langs.map(({ code, label }) => (
                <button
                    key={code}
                    onClick={() => setLang(code)}
                    aria-label={
                        code === "en"
                            ? "Switch to English"
                            : "Chuyển sang tiếng Việt"
                    }
                    className={`px-2.5 py-1.5 transition-colors ${
                        lang === code
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                    {label}
                </button>
            ))}
        </div>
    );
};

const ThemeToggle = () => {
    const { theme, setTheme } = useTheme();
    const isDark =
        theme === "dark" ||
        (theme === "system" &&
            window.matchMedia("(prefers-color-scheme: dark)").matches);
    return (
        <button
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label="Toggle dark mode"
            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
        >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
    );
};

export const Header = ({ user, onLogout }: HeaderProps) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const { t, lang } = useI18n();
    const registerLabel = lang === "en" ? "Sign up" : "Đăng ký";
    const closeMenus = useCallback(() => {
        setIsMobileMenuOpen(false);
        setIsDropdownOpen(false);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node)
            ) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () =>
            document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <header className="site-header fixed inset-x-0 top-0 z-50 border-b">
            <div className="site-header-inner">
                {/* Logo + Nav */}
                <div className="site-header-leading">
                    <Link
                        to="/"
                        aria-label="PiEMind"
                        onClick={closeMenus}
                        className="site-header-brand"
                    >
                        <img
                            alt=""
                            className="site-header-mascot"
                            src="/logo.webp"
                        />
                        <span className="site-header-wordmark" aria-hidden>
                            Pie<span>Mind</span>
                        </span>
                    </Link>
                    <nav aria-label="Menu chính" className="site-header-nav">
                        <Navigation />
                    </nav>
                </div>

                {/* Desktop Actions */}
                <div className="site-header-tools">
                    <SiteSearch onOpen={closeMenus} />
                    {user ? <NotificationsBell /> : null}
                    <div className="site-header-desktop">
                        <Popover>
                            <PopoverTrigger
                                render={
                                    <button
                                        type="button"
                                        className="site-header-preferences"
                                    />
                                }
                                aria-label={
                                    lang === "en"
                                        ? "Display preferences"
                                        : "Cài đặt hiển thị"
                                }
                            >
                                <Settings2 size={18} aria-hidden />
                            </PopoverTrigger>
                            <PopoverContent
                                align="end"
                                sideOffset={10}
                                className="w-auto min-w-40 p-3"
                            >
                                <PopoverTitle>
                                    {lang === "en"
                                        ? "Display preferences"
                                        : "Cài đặt hiển thị"}
                                </PopoverTitle>
                                <div className="flex items-center justify-between gap-3">
                                    <LangSwitch />
                                    <ThemeToggle />
                                </div>
                            </PopoverContent>
                        </Popover>

                        {user ? (
                            <div className="relative" ref={dropdownRef}>
                                <button
                                    type="button"
                                    aria-expanded={isDropdownOpen}
                                    aria-label={user.name}
                                    onClick={() =>
                                        setIsDropdownOpen(!isDropdownOpen)
                                    }
                                    className="flex items-center gap-1 pl-1 pr-1.5 py-1 rounded-full hover:bg-muted transition-colors"
                                >
                                    <img
                                        src={
                                            user.avatar ||
                                            user.avatar_url ||
                                            "https://ui-avatars.com/api/?name=" +
                                                encodeURIComponent(
                                                    user.name || "U",
                                                ) +
                                                "&background=F38181&color=fff&bold=true"
                                        }
                                        alt={user.name}
                                        className="w-8 h-8 rounded-full object-cover"
                                    />
                                    <ChevronDown
                                        size={14}
                                        className={`text-muted-foreground transition-transform ${isDropdownOpen ? "rotate-180" : ""}`}
                                    />
                                </button>

                                {isDropdownOpen && (
                                    <div className="absolute right-0 top-full mt-2 w-56 bg-card border border-border rounded-xl shadow-md py-2 z-50">
                                        <div className="px-4 py-3 border-b border-border">
                                            <p className="text-sm font-semibold text-foreground truncate">
                                                {user.name}
                                            </p>
                                        </div>
                                        <Link
                                            to="/my-courses"
                                            onClick={() =>
                                                setIsDropdownOpen(false)
                                            }
                                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:bg-muted transition-colors"
                                        >
                                            <BookOpen size={16} />
                                            {t("header.myCourses")}
                                        </Link>
                                        <Link
                                            to="/profile"
                                            onClick={() =>
                                                setIsDropdownOpen(false)
                                            }
                                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:bg-muted transition-colors"
                                        >
                                            <User size={16} />
                                            {t("header.profile")}
                                        </Link>
                                        <Link
                                            to="/profile?tab=history"
                                            onClick={() =>
                                                setIsDropdownOpen(false)
                                            }
                                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:bg-muted transition-colors"
                                        >
                                            <History size={16} />
                                            {t("header.bookingHistory")}
                                        </Link>
                                        <button
                                            onClick={() => {
                                                onLogout?.();
                                                setIsDropdownOpen(false);
                                            }}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                                        >
                                            <LogOut size={16} />
                                            {t("header.logout")}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                <Link
                                    to="/student/login"
                                    className="site-header-auth"
                                >
                                    {t("header.login")}
                                </Link>
                                <Link
                                    to="/student/register"
                                    className="site-header-auth site-header-auth-primary"
                                >
                                    {registerLabel}
                                </Link>
                            </>
                        )}
                    </div>

                    {/* Mobile Menu Toggle */}
                    <div className="site-header-mobile">
                        {user ? <NotificationsBell /> : null}
                        <ThemeToggle />
                        <button
                            className="p-2 text-muted-foreground"
                            aria-label="Toggle menu"
                            aria-expanded={isMobileMenuOpen}
                            aria-controls="site-header-mobile-menu"
                            onClick={() =>
                                setIsMobileMenuOpen(!isMobileMenuOpen)
                            }
                        >
                            {isMobileMenuOpen ? (
                                <X size={24} />
                            ) : (
                                <Menu size={24} />
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {isMobileMenuOpen && (
                <div
                    id="site-header-mobile-menu"
                    className="site-header-mobile-menu absolute inset-x-0 top-full border-t border-border bg-background shadow-md"
                >
                    <nav
                        aria-label="Menu chính"
                        className="mx-auto max-w-[1280px] px-4 py-4 sm:px-6"
                    >
                        <div
                            className="flex flex-col gap-1"
                            onClick={() => setIsMobileMenuOpen(false)}
                        >
                            <Navigation />
                        </div>
                        <div
                            className="mt-3 flex items-center gap-3 border-t border-border pt-3"
                            onClick={() => setIsMobileMenuOpen(false)}
                        >
                            {user ? (
                                <>
                                    <Link
                                        to="/profile"
                                        className="site-header-auth flex-1"
                                    >
                                        {t("header.profile")}
                                    </Link>
                                    <button
                                        onClick={() => {
                                            onLogout?.();
                                            setIsMobileMenuOpen(false);
                                        }}
                                        className="flex-1 rounded-full bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive"
                                    >
                                        {t("header.logout")}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link
                                        to="/student/login"
                                        className="flex-1 rounded-full bg-muted px-4 py-2 text-center text-sm font-semibold text-foreground"
                                    >
                                        {t("header.login")}
                                    </Link>
                                    <Link
                                        to="/student/register"
                                        className="site-header-auth site-header-auth-primary flex-1"
                                    >
                                        {registerLabel}
                                    </Link>
                                </>
                            )}
                        </div>
                        <div className="mt-3 flex justify-end">
                            <LangSwitch />
                        </div>
                    </nav>
                </div>
            )}
        </header>
    );
};
