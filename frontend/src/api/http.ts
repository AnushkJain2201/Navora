import { BASE_URL } from "./config"

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

function defaultMessage(status: number): string {
  switch (status) {
    case 401: return "Please log in again."
    case 403: return "You don't have permission to do that."
    case 404: return "We couldn't find that."
    case 413: return "That file is too large."
    case 429: return "Too many requests. Please slow down."
    default:
      return status >= 500
        ? "Something went wrong on our side. Please try again."
        : "That request didn't work. Please try again."
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  let message = ""
  try {
    const body = (await response.json()) as Record<string, unknown>
    // Spring's built-in error JSON has a "timestamp" key; its "error" is only a status phrase
    if (typeof body.error === "string" && !("timestamp" in body)) {
      message = body.error
    }
  } catch {
    // empty or non-JSON body (for example an nginx error page)
  }
  return new ApiError(message || defaultMessage(response.status), response.status)
}

export async function request(path: string, init: RequestInit = {}, token?: string): Promise<Response> {
  const headers = new Headers(init.headers)
  if (token) headers.set("Authorization", `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0)
  }

  if (!response.ok) throw await toApiError(response)
  return response
}

export function errorMessage(err: unknown, fallback = "Something went wrong."): string {
  return err instanceof Error ? err.message : fallback
}