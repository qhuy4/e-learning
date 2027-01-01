import axios, {
    type AxiosInstance,
    type InternalAxiosRequestConfig,
} from "axios";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

const refreshClient = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
});

/**
 * Refresh token lưu ở cookie http-only. Mỗi app tạo 2 axios instance
 * (khác prefix) nhưng cùng gọi 1 endpoint refresh. Nếu để từng instance tự
 * refresh thì 2 request 401 song song sẽ gửi CÙNG 1 refresh token cũ =>
 * server coi là "reuse" và thu hồi cả token family => người dùng bị văng
 * logout oan. Promise refresh vì vậy dùng chung theo refreshPath
 * (single-flight): mọi request 401 cùng chờ chung 1 lần refresh.
 */
const refreshFlights = new Map<string, Promise<string>>();

async function requestNewAccessToken(
    refreshPath: string,
    setToken: (token: string) => void,
): Promise<string> {
    const response = await refreshClient.post<{
        data: { accessToken: string };
    }>(refreshPath);
    const newAccessToken = response.data.data.accessToken;

    setToken(newAccessToken);
    return newAccessToken;
}

function refreshOnce(
    refreshPath: string,
    setToken: (token: string) => void,
): Promise<string> {
    const running = refreshFlights.get(refreshPath);
    if (running) return running;

    const flight = requestNewAccessToken(refreshPath, setToken).finally(() => {
        if (refreshFlights.get(refreshPath) === flight) {
            refreshFlights.delete(refreshPath);
        }
    });

    refreshFlights.set(refreshPath, flight);
    return flight;
}

/** Refresh sớm 30 giây trước khi access token hết hạn. */
const REFRESH_SKEW_MS = 30_000;

/**
 * Đọc `exp` trong JWT (không cần verify) để biết token đã/sắp hết hạn chưa.
 * Token không phải JWT hoặc payload lỗi => coi như chưa hết hạn để không
 * ảnh hưởng luồng bình thường.
 */
function isTokenExpiringSoon(token: string): boolean {
    try {
        const payloadPart = token.split(".")[1];
        if (!payloadPart) return false;

        const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64.padEnd(
            base64.length + ((4 - (base64.length % 4)) % 4),
            "=",
        );
        const payload = JSON.parse(atob(padded)) as { exp?: number };

        if (typeof payload.exp !== "number") return false;

        return payload.exp * 1000 - Date.now() <= REFRESH_SKEW_MS;
    } catch {
        return false;
    }
}

export const createApi = (
    getToken: () => string | null,
    setToken: (token: string) => void,
    logout: () => void,
    prefix = "",
    refreshPath = "",
): AxiosInstance => {
    const api = axios.create({
        baseURL: `${API_BASE_URL}${prefix}`,
        withCredentials: true,
    });

    // Request interceptor
    api.interceptors.request.use(async (config) => {
        let token = getToken();

        // Token đã/sắp hết hạn: chủ động refresh trước khi gửi để tránh 401
        // không cần thiết (mỗi lần token hết hạn sẽ có một loạt request lỗi).
        // Nếu refresh thất bại thì vẫn gửi token cũ; response 401 sẽ kích
        // hoạt logout như bình thường.
        if (token && refreshPath && isTokenExpiringSoon(token)) {
            try {
                token = await refreshOnce(refreshPath, setToken);
            } catch {
                // Giữ token cũ để response interceptor xử lý 401.
            }
        }

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    });

    // Response interceptor
    api.interceptors.response.use(
        (response) => response,

        async (error) => {
            const originalRequest =
                error.config as RetryableRequestConfig;

            if (
                error.response?.status !== 401 ||
                // A rejected Google credential cannot be fixed by refreshing a PiEMind session.
                originalRequest.url === "/auth/google" ||
                originalRequest._retry ||
                !refreshPath
            ) {
                return Promise.reject(error);
            }

            originalRequest._retry = true;

            try {
                const newAccessToken = await refreshOnce(refreshPath, setToken);

                originalRequest.headers.Authorization =
                    `Bearer ${newAccessToken}`;

                return api(originalRequest);
            } catch (refreshError) {
                logout();

                return Promise.reject(refreshError);
            }
        },
    );

    return api;
};
