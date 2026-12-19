import { QueryClient } from "@tanstack/react-query";

/**
 * QueryClient dùng chung của client app. Đặt ở module riêng để logout có thể
 * gọi queryClient.clear() (tránh lẫn cache giữa 2 tài khoản - B2).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
