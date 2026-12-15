import {
    Outlet,
    useLocation,
    useNavigate,
    useNavigationType,
} from "react-router";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useCallback, useLayoutEffect, useRef } from "react";

export const MainLayout = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { pathname, hash } = useLocation();
    const navigationType = useNavigationType();
    const lastPathname = useRef<string>(null);

    useLayoutEffect(() => {
        const changedPage = lastPathname.current !== pathname;
        lastPathname.current = pathname;

        if (hash) {
            document.getElementById(hash.slice(1))?.scrollIntoView();
        } else if (changedPage && navigationType !== "POP") {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }
    }, [pathname, hash, navigationType]);

    const handleLogout = useCallback(() => {
        logout();
        navigate("/student/login");
    }, [logout, navigate]);

    return (
        <div className="site-layout min-h-screen flex flex-col">
            <Header user={user} onLogout={handleLogout} />
            <main className="site-main flex-grow">
                <Outlet />
            </main>
            <Footer />
        </div>
    );
};
