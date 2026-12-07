import { LoginForm } from "@/features/auth/components/login-form"
import { PortalBrand } from "@fe/components/ui/portal-brand"

export default function LoginPage() {
    return (
        <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
            <div className="w-full max-w-sm">
                <PortalBrand subtitle="Cổng giảng viên" className="mb-5" />
                <LoginForm />
            </div>
        </div>
    )
}
