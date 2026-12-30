import { useMutation } from "@tanstack/react-query";
import { authService } from "../services/auth.service";
import { useAuth } from "./use-auth";

export const useGoogleLogin = () => {
  const { login } = useAuth();

  return useMutation({
    mutationFn: (credential: string) =>
      authService.loginWithGoogle({ credential }),
    onSuccess: (data) => {
      login(data.accessToken, data.user);
    },
  });
};
