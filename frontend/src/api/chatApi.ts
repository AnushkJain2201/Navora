import { request } from "./http"

export interface ChatSessionSummary {
    id: string;
    title: string;
    createdAt: string;
}

export interface ChatMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string
}

export interface AskResponse {
    sessionId: string;
    answer: string;
    sources: string[];
}

export async function askQuestion(sessionId: string | null, question: string, token: string): Promise<AskResponse> {
  const response = await request(
    "/api/chat/ask",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, question }),
    },
    token
  )
  return response.json()
}

export async function getChatSessions(token: string): Promise<ChatSessionSummary[]> {
  return (await request("/api/chat/sessions", {}, token)).json()
}

export async function getSessionMessages(sessionId: string, token: string): Promise<ChatMessage[]> {
  return (await request(`/api/chat/sessions/${sessionId}/messages`, {}, token)).json()
}

export async function renameSession(sessionId: string, title: string, token: string): Promise<ChatSessionSummary> {
  const response = await request(
    `/api/chat/sessions/${sessionId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
    token
  )
  return response.json()
}

export async function deleteSession(sessionId: string, token: string): Promise<void> {
  await request(`/api/chat/sessions/${sessionId}`, { method: "DELETE" }, token)
}