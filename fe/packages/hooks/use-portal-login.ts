import {useState} from "react";
import { loginErrorMessage } from "@fe/lib/auth-error";

export function usePortalLogin<TCredentials, TUser>(
    request: (credentials: TCredentials) => Promise<{ data: { accessToken: string; user: TUser } }>,
    storeAuth: (auth: { token: string; user: TUser }) => void,
) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const login = async (data: TCredentials) => {
        try {
            setLoading(true);
            setError(null);

            const result = await request(data);

            const loginResp = result.data;

            storeAuth({ token: loginResp.accessToken, user: loginResp.user });

            localStorage.setItem(
                "accessToken",
                loginResp.accessToken,
            );
            localStorage.setItem(
                "user",
                JSON.stringify(loginResp.user)
            );
            return loginResp;
        } catch (error) {
            setError(loginErrorMessage(error));
            throw error;
        } finally {
            setLoading(false);
        }
    };

    return {
        login,
        loading,
        error,
    };
}
