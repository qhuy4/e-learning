import type {
    LoginRequest,
    LoginResponse,
} from "@/features/auth/types/login";
import {instructorApi, instructorRootApi} from "@/shared/lib/axios.ts";

export interface ResetPasswordRequest {
    token: string;
    password: string;
    confirmPassword: string;
}

export interface ChangePasswordRequest {
    currentPassword: string;
    newPassword: string;
}

export const authService = {
    async login(data: LoginRequest | { credential: string }): Promise<LoginResponse> {
        const response = await instructorApi.post<LoginResponse>(
            "credential" in data ? "/auth/google" : "/auth/login",
            data,
        );

        return response.data;
    },

    /**
     * Gửi liên kết đặt lại mật khẩu. BE chỉ gửi khi email là tài khoản giảng
     * viên, và link trong email trỏ về cổng giảng viên.
     */
    async forgotPassword(email: string): Promise<void> {
        await instructorApi.post("/auth/forgot-password", { email });
    },

    async resetPassword(payload: ResetPasswordRequest): Promise<void> {
        await instructorApi.post("/auth/reset-password", payload);
    },

    /** Đổi mật khẩu khi đang đăng nhập (endpoint dùng chung cho mọi role). */
    async changePassword(payload: ChangePasswordRequest): Promise<void> {
        await instructorRootApi.post("/auth/change-password", payload);
    },
};
