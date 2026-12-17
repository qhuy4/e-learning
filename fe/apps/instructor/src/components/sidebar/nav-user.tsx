import { useNavigate } from "react-router";
import { PortalNavUser } from "@fe/components/ui/portal-nav-user";
import { useAuth } from "@/features/auth/hook/useAuth";
import { logout } from "@/shared/lib/axios";

export function NavUser() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <PortalNavUser
      user={user}
      initials="GV"
      fallbackName="Giảng viên"
      onAccount={() => navigate("/profile")}
      onPayments={() => navigate("/payments")}
      onNotifications={() => navigate("/notifications")}
      onLogout={() => {
        logout();
        navigate("/login", { replace: true });
      }}
    />
  );
}
