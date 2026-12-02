import axios, {
    type AxiosInstance,
    type InternalAxiosRequestConfig,
} from "axios";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const refreshClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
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

export const createApi = (
    getToken: () => string | null,
    setToken: (token: string) => void,
    logout: () => void,
    prefix = "",
    refreshPath = "",
): AxiosInstance => {
    const api = axios.create({
        baseURL: `${import.meta.env.VITE_API_URL}${prefix}`,
        withCredentials: true,
    });

    // Request interceptor
    api.interceptors.request.use((config) => {


        const token = getToken();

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