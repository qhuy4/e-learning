import { LoginForm } from "@/features/auth/components/login-form";
import { InstructorAuthScreen } from "./instructor-auth-screen.tsx";

export default function LoginPage() {
    return (
        <InstructorAuthScreen>
            <LoginForm />
        </InstructorAuthScreen>
    );
}
