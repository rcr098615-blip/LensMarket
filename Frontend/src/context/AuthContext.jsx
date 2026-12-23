
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import AuthContext from "./auth-context";
import { apiUrl } from "../config/api";

export function AuthProvider({ children }) {
    const [accessToken, setAccessToken] = useState(
        () => sessionStorage.getItem("accessToken")
    );

    const [refreshToken, setRefreshToken] = useState(
        () => sessionStorage.getItem("refreshToken")
    );

    const [user, setUser] = useState(null);

const [userLoading, setUserLoading] = useState(
    Boolean(accessToken)
);

    // Share one refresh request between simultaneous 401 responses.
    const refreshPromiseRef = useRef(null);

    // Prevent a late refresh response from restoring a session after logout/new login.
    const authVersionRef = useRef(0);

    const isAuthenticated = Boolean(accessToken);



    const login = useCallback((access, refresh) => {
        authVersionRef.current += 1;
        refreshPromiseRef.current = null;

        setUser(null);
        setUserLoading(true);

        sessionStorage.setItem("accessToken", access);
        sessionStorage.setItem("refreshToken", refresh);

        setAccessToken(access);
        setRefreshToken(refresh);
    }, []);

    const logout = useCallback(async () => {
    // Invalidate ongoing refresh operations.
    authVersionRef.current += 1;
    refreshPromiseRef.current = null;

    setUser(null);
    setUserLoading(false);

    // Capture the refresh token before clearing local storage.
    const currentRefreshToken = sessionStorage.getItem("refreshToken");

    // Clear the local session immediately.
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");

    setAccessToken(null);
    setRefreshToken(null);

    // No backend request is necessary without a refresh token.
    if (!currentRefreshToken) return;

    try {
        await fetch(apiUrl("/api/auth/logout/"), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                refresh: currentRefreshToken,
            }),
        });
    } catch (error) {
        console.error("Logout request failed:", error);
    }
}, []);
    const refreshAccessToken = useCallback(async () => {
        const currentRefreshToken = sessionStorage.getItem("refreshToken");

        if (!currentRefreshToken) {
            await logout();
            return null;
        }

        // If another request is already refreshing, wait for that same promise.
        if (!refreshPromiseRef.current) {
            const authVersionAtStart = authVersionRef.current;

            const refreshPromise = (async () => {
                try {
                    const response = await fetch(apiUrl("/api/auth/token/refresh/"), {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            refresh: currentRefreshToken,
                        }),
                    });

                    const result = await response.json().catch(() => ({}));

                    // Ignore a response belonging to a session that has since changed.
                    if (authVersionAtStart !== authVersionRef.current) {
                        return null;
                    }

                    if (!response.ok || !result.access) {
                        // A rejected/expired refresh token means the user must sign in again.
                        // Do not clear the session for server errors such as HTTP 500.
                        if (response.status === 400 || response.status === 401) {
                            await logout();
                        }
                        return null;
                    }

                    sessionStorage.setItem("accessToken", result.access);
                    setAccessToken(result.access);

                    // SimpleJWT may return a rotated refresh token if rotation is enabled.
                    if (result.refresh) {
                        sessionStorage.setItem("refreshToken", result.refresh);
                        setRefreshToken(result.refresh);
                    }

                    return result.access;
                } catch (error) {
                    // A temporary network failure should not automatically destroy the session.
                    console.error("Access-token refresh request failed:", error);
                    return null;
                }
            })();

            refreshPromiseRef.current = refreshPromise;

            // Clear only this promise; do not clear a newer refresh started after login/logout.
            refreshPromise.then(() => {
                if (refreshPromiseRef.current === refreshPromise) {
                    refreshPromiseRef.current = null;
                }
            });
        }

        return refreshPromiseRef.current;
    }, [logout]);

    const apiFetch = useCallback(async (url, options = {}) => {
        const { headers: suppliedHeaders, ...fetchOptions } = options;
        const accessTokenUsed = sessionStorage.getItem("accessToken");
        const authVersionAtRequestStart = authVersionRef.current;

        const headers = new Headers(suppliedHeaders || {});

        if (accessTokenUsed) {
            headers.set("Authorization", `Bearer ${accessTokenUsed}`);
        }

        const response = await fetch(apiUrl(url), {
            ...fetchOptions,
            headers,
        });

        // Only attempt refresh for a 401 from a request that used our stored access token.
        if (response.status !== 401 || !accessTokenUsed) {
            return response;
        }

        // The session may have changed while the first request was in flight.
        if (authVersionAtRequestStart !== authVersionRef.current) {
            return response;
        }

        // Another request may already have refreshed the token while this request was pending.
        let newAccessToken = sessionStorage.getItem("accessToken");

        if (!newAccessToken || newAccessToken === accessTokenUsed) {
            newAccessToken = await refreshAccessToken();
        }

        if (!newAccessToken) {
            return response;
        }

        const retryHeaders = new Headers(suppliedHeaders || {});
        retryHeaders.set("Authorization", `Bearer ${newAccessToken}`);

        // Retry the original request exactly once. FormData bodies remain FormData;
        // this helper deliberately does not set Content-Type.
        const retryResponse = await fetch(apiUrl(url), {
            ...fetchOptions,
            headers: retryHeaders,
        });

        if (
            retryResponse.status === 401 &&
            authVersionAtRequestStart === authVersionRef.current
        ) {
            await logout();
        }

        return retryResponse;
    }, [logout, refreshAccessToken]);


    useEffect(() => {
    let cancelled = false;

    if (!accessToken) 
    {
        return;
    }

    const fetchCurrentUser = async () => {
        

        try {
            const response = await apiFetch("/api/auth/me/");
            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.detail || "Unable to retrieve account information."
                );
            }

            if (!cancelled) {
                setUser(result);
            }

        } catch (error) {
            if (!cancelled) {
                setUser(null);
                console.error("Unable to retrieve current user:", error);
            }
        } finally {
            if (!cancelled) {
                setUserLoading(false);
            }
        }
    };

    fetchCurrentUser();

    return () => {
        cancelled = true;
    };
}, [accessToken, apiFetch]);


const contextValue = useMemo(() => ({
    accessToken,
    refreshToken,
    isAuthenticated,
    user,
    userLoading,
    login,
    logout,
    apiFetch,
}), [
    accessToken,
    refreshToken,
    isAuthenticated,
    user,
    userLoading,
    login,
    logout,
    apiFetch,
]);

    return (
        <AuthContext.Provider value={contextValue}>
            {children}
        </AuthContext.Provider>
    );
}

