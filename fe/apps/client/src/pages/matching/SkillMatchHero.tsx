import { useState } from "react";
import { ArrowRight, CircleCheck, CircleHelp, Layers3 } from "lucide-react";
import { buttonVariants } from "@fe/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import "./skill-match-hero.css";

const STAGES = [
    ["match.hero.step1Label", "match.hero.step1Value"],
    ["match.hero.step2Label", "match.hero.step2Value"],
    ["match.hero.step3Label", "match.hero.step3Value"],
    ["match.hero.step4Label", "match.hero.step4Value"],
] as const;

const HIGHLIGHTS = [
    "match.hero.assessment",
    "match.hero.roadmap",
    "match.hero.instructors",
] as const;

export function SkillMatchHero() {
    const { t } = useI18n();
    const [showGuide, setShowGuide] = useState(false);

    return (
        <div className="skill-match-intro">
            <header className="skill-match-hero">
                <div className="min-w-0">
                    <p className="skill-match-hero-label">
                        <Layers3 size={17} aria-hidden />
                        {t("match.hero.eyebrow")}
                    </p>
                    <h1>
                        {t("match.hero.title")}{" "}
                        <span>
                            {t("match.hero.with")} <strong>PiEMind</strong>
                        </span>
                    </h1>
                    <p className="client-page-description skill-match-hero-description">
                        {t("match.hero.subtitle")}
                    </p>
                    <div className="skill-match-hero-actions">
                        <a
                            href="#skill-assessment"
                            className={
                                buttonVariants() + " skill-match-hero-start"
                            }
                        >
                            {t("match.hero.start")}{" "}
                            <ArrowRight size={17} aria-hidden />
                        </a>
                        <button
                            type="button"
                            className={
                                buttonVariants({ variant: "outline" }) +
                                " skill-match-hero-guide"
                            }
                            aria-expanded={showGuide}
                            aria-controls="skill-match-guide"
                            onClick={() => setShowGuide((open) => !open)}
                        >
                            <CircleHelp size={17} aria-hidden />
                            {t("match.hero.how")}
                        </button>
                    </div>
                    <ul className="skill-match-hero-highlights">
                        {HIGHLIGHTS.map((key) => (
                            <li key={key}>
                                <CircleCheck size={16} aria-hidden />
                                {t(key)}
                            </li>
                        ))}
                    </ul>
                </div>
                <img
                    className="skill-match-hero-image"
                    src="/skill-match-assessment.png"
                    width={955}
                    height={600}
                    alt={t("match.hero.illustration")}
                    fetchPriority="high"
                />
            </header>
            <section
                id="skill-match-guide"
                className="skill-match-guide"
                hidden={!showGuide}
            >
                <h2>{t("match.hero.how")}</h2>
                <ol>
                    {STAGES.map(([title, description], index) => (
                        <li key={title}>
                            <span aria-hidden>{index + 1}</span>
                            <div>
                                <strong>{t(title)}</strong>
                                <p>{t(description)}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </section>
        </div>
    );
}
