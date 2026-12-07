import { NavLink } from "react-router";
import { useI18n } from "@/i18n/use-i18n";

const linkClass = ({ isActive }: { isActive: boolean }) =>
    "site-nav-link" + (isActive ? " site-nav-link-active" : "");

export function Navigation() {
    const { t } = useI18n();

    return (
        <>
            <NavLink to="/courses" className={linkClass}>
                {t("nav.courses")}
            </NavLink>
            <NavLink to="/blog" className={linkClass}>
                {t("nav.articles")}
            </NavLink>
            <NavLink to="/practice" className={linkClass}>
                {t("nav.exams")}
            </NavLink>
            <NavLink to="/instructors" className={linkClass}>
                {t("nav.instructors")}
            </NavLink>
            <NavLink to="/become-instructors" className={linkClass}>
                {t("nav.becomeInstructor")}
            </NavLink>
            <NavLink to="/skill-match" className={linkClass}>
                {t("nav.skillMatch")}
            </NavLink>
        </>
    );
}
