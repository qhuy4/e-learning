import type { ReactNode } from "react";
import {
    ArrowRight,
    FileText,
    LifeBuoy,
    Mail,
    ShieldCheck,
    type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@fe/components/ui/button";
import "./support-pages.css";

const pageArt = {
    help: { icon: LifeBuoy, imageHeight: 550 },
    terms: { icon: FileText, imageHeight: 733 },
    privacy: { icon: ShieldCheck, imageHeight: 550 },
    contact: { icon: Mail, imageHeight: 550 },
};

export function InfoHero({
    variant,
    title,
    description,
    category,
    children,
}: {
    variant: keyof typeof pageArt;
    title: string;
    description: string;
    category: string;
    children?: ReactNode;
}) {
    const { icon: Icon, imageHeight } = pageArt[variant];
    return (
        <header className={`support-hero support-hero--${variant}`}>
            <div className="min-w-0">
                <p className="support-hero-label">
                    <Icon size={16} aria-hidden />
                    {category}
                </p>
                <h1>{title}</h1>
                <p className="client-page-description support-hero-description">
                    {description}
                </p>
                {children}
            </div>
            <div className="support-hero-art">
                <img
                    src={`/support-${variant}.jpg`}
                    alt=""
                    width={1100}
                    height={imageHeight}
                    fetchPriority="high"
                />
            </div>
        </header>
    );
}

export function InfoLink({
    to,
    children,
}: {
    to: string;
    children: ReactNode;
}) {
    return (
        <Link to={to} className="support-text-link">
            {children}
            <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
    );
}

export function InfoCallout({
    title,
    description,
    action,
    to,
    icon: Icon,
}: {
    title: string;
    description: string;
    action: string;
    to: string;
    icon: LucideIcon;
}) {
    return (
        <section className="support-callout">
            <div className="flex items-start gap-4">
                <span className="support-topic-icon size-11">
                    <Icon className="size-5" aria-hidden />
                </span>
                <div>
                    <h2 className="text-xl font-bold leading-tight">{title}</h2>
                    <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                </div>
            </div>
            <Link
                to={to}
                className={
                    buttonVariants({ size: "lg" }) +
                    " support-primary w-fit shrink-0"
                }
            >
                {action}
                <ArrowRight className="size-4" aria-hidden />
            </Link>
        </section>
    );
}
