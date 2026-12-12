import { useDispatch } from "react-redux";
import { usePortalLogin } from "@fe/hooks/use-portal-login";
import { authService } from "@/features/auth/service/authService";
import { setAuth } from "@/features/auth/store/authSlice";

export function useLogin() {
    const dispatch = useDispatch();
    return usePortalLogin(authService.login, (auth) => dispatch(setAuth(auth)));
}
