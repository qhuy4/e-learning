import { QueryClient } from "@tanstack/react-query";

/**
 * QueryClient dùng chung của instructor app. Đặt ở module riêng để logout có thể
 * gọi queryClient.clear() (tránh lẫn cache giữa 2 tài khoản - B2).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
