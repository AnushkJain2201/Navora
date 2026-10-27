import { LoginCredentials, RegisterCredentials, User } from "@/types/auth"
import { request } from "./http"

interface AuthResponse {
  token: string
  email: string
  name: string
}

async function postAuth(path: string, payload: unknown): Promise<{ token: string; user: User }> {
  const response = await request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  const data: AuthResponse = await response.json()
  return { token: data.token, user: { email: data.email, name: data.name } }
}

export const login = (credentials: LoginCredentials) => postAuth("/api/auth/login", credentials)

export const register = (credentials: RegisterCredentials) => postAuth("/api/auth/register", credentials)