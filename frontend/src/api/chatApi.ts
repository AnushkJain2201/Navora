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