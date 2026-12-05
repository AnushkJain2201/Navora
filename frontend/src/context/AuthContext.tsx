import { AuthState, LoginCredentials, RegisterCredentials } from "@/types/auth";
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { login as loginApi, register as registerApi } from "../api/authApi"
import { setUnauthorizedHandler } from "../api/http"

interface AuthContextValue extends AuthState {
    login: (credentials: LoginCredentials) => Promise<void>,
    register: (credentials: RegisterCredentials) => Promise<void>,
    logout: () => void,
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = "navora_token"
const USER_KEY = "navora_user"

function isTokenExpired(token: string): boolean {
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
        return typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()
    } catch {
        return true
    }
}

function readStoredSession(): { token: string | null; user: AuthState["user"]; expired: boolean } {
    try {
        const savedToken = localStorage.getItem(TOKEN_KEY)
        const savedUser = localStorage.getItem(USER_KEY)
        if (savedToken && savedUser) {
            if (!isTokenExpired(savedToken)) {
                return { token: savedToken, user: JSON.parse(savedUser), expired: false }
            }
            localStorage.removeItem(TOKEN_KEY)
            localStorage.removeItem(USER_KEY)
            return { token: null, user: null, expired: true }
        }
    } catch {
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
    }
    return { token: null, user: null, expired: false }
}

export const AuthProvider = ({children}: {children: ReactNode}) => {
    const [initial] = useState(readStoredSession)
    const [token, setToken] = useState<string | null>(initial.token)
    const [user, setUser] = useState<AuthState["user"]>(initial.user)

    const logout = useCallback(() => {
        setToken(null);
        setUser(null);
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
    }, [])

    useEffect(() => {
        if (initial.expired) {
            toast.info("Your session expired. Please log in again.", { id: "session-expired" })
        }
    }, [initial.expired])

    useEffect(() => {
        setUnauthorizedHandler(() => {
            logout()
            toast.info("Your session expired. Please log in again.", { id: "session-expired" })
        })
        return () => setUnauthorizedHandler(null)
    }, [logout])

    const login = async (credentials: LoginCredentials) => {
        const response = await loginApi(credentials);
        setToken(response.token)
        setUser(response.user)
        localStorage.setItem(TOKEN_KEY, response.token)
        localStorage.setItem(USER_KEY, JSON.stringify(response.user))
    }

    const register = async (credentials: RegisterCredentials) => {
        const response = await registerApi(credentials);
        setToken(response.token)
        setUser(response.user)
        localStorage.setItem(TOKEN_KEY, response.token)
        localStorage.setItem(USER_KEY, JSON.stringify(response.user))
    }

    const value: AuthContextValue = {
        token,
        user,
        isAuthenticated: token !== null,
        login,
        register,
        logout,
    }

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = (): AuthContextValue => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}