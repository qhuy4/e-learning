import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./shared/lib/query-client";
import { Toaster } from "sonner";
import { AuthProvider } from "./features/auth/contexts/auth-context";
import { I18nProvider } from "./i18n/i18n-provider";
import { ThemeProvider } from "./components/theme-provider";
import { AppRouter } from "./routes";
import { AppVersion } from "@fe/components/common/AppVersion";

export default function App() {
    return (
        <ThemeProvider>
            <I18nProvider>
                <QueryClientProvider client={queryClient}>
                    <AuthProvider>
                        <AppRouter />
                        <Toaster position="top-right" richColors />
                        <AppVersion
                            version={import.meta.env.VITE_APP_VERSION}
                        />
                    </AuthProvider>
                </QueryClientProvider>
            </I18nProvider>
        </ThemeProvider>
    );
}
