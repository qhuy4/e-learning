import { useMutation } from "@tanstack/react-query";
import { authService } from "@/features/auth/service/authService";

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      authService.changePassword(data),
  });
}
