import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "@fe/style/global.css"
import {router} from "@/router";
import {RouterProvider} from "react-router";
import {Toaster} from "sonner";

const root = document.documentElement;
import { Provider } from "react-redux";
import {store} from "@/shared/stores/store.ts";
import {QueryClientProvider} from "@tanstack/react-query";
import {queryClient} from "@/shared/lib/query-client";
import { ThemeProvider } from "@fe/components/ui/portal-theme-provider";

root.classList.add("dark");
createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Provider store={store}>
            <QueryClientProvider client={queryClient}>
                <ThemeProvider
                    defaultTheme="dark"
                    storageKey="vite-ui-theme"
                >
                    <RouterProvider router={router} />
                    <Toaster richColors position="top-right" />
                </ThemeProvider>
            </QueryClientProvider>
        </Provider>
    </StrictMode>,
)
