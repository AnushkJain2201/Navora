import { ApiError, request } from "./http";

export interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sources?: string[];
}

export interface AskResponse {
  sessionId: string;
  answer: string;
  sources: string[];
}

export interface StreamResult {
  sessionId: string;
  sources: string[];
}

export async function askQuestion(
  sessionId: string | null,
  question: string,
  token: string,
): Promise<AskResponse> {
  const response = await request(
    "/api/chat/ask",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, question }),
    },
    token,
  );
  return response.json();
}

export async function getChatSessions(
  token: string,
): Promise<ChatSessionSummary[]> {
  return (await request("/api/chat/sessions", {}, token)).json();
}

export async function getSessionMessages(
  sessionId: string,
  token: string,
): Promise<ChatMessage[]> {
  return (
    await request(`/api/chat/sessions/${sessionId}/messages`, {}, token)
  ).json();
}

export async function renameSession(
  sessionId: string,
  title: string,
  token: string,
): Promise<ChatSessionSummary> {
  const response = await request(
    `/api/chat/sessions/${sessionId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
    token,
  );
  return response.json();
}

export async function deleteSession(
  sessionId: string,
  token: string,
): Promise<void> {
  await request(`/api/chat/sessions/${sessionId}`, { method: "DELETE" }, token);
}

export async function streamQuestion(
  sessionId: string | null,
  question: string,
  token: string,
  onToken: (text: string) => void,
): Promise<StreamResult> {
  const response = await request(
    "/api/chat/ask/stream",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, question }),
    },
    token,
  );

  if (!response.body) {
    throw new ApiError("Your browser does not support streaming responses.", 0);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const state: { result: StreamResult | null } = { result: null };
  let buffer = "";

  const handleEvent = (raw: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of raw.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:"))
        dataLines.push(line.slice(5).trimStart());
    }
    if (dataLines.length === 0) return;

    const data = JSON.parse(dataLines.join("\n"));
    if (event === "token") {
      onToken(data.t);
    } else if (event === "done") {
      state.result = { sessionId: data.sessionId, sources: data.sources ?? [] };
    } else if (event === "error") {
      throw new ApiError(
        data.message ?? "Something went wrong. Please try again.",
        500,
      );
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        handleEvent(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf("\n\n");
      }
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError("The connection was interrupted. Please try again.", 0);
  } finally {
    reader.cancel().catch(() => {});
  }

  if (!state.result) {
    throw new ApiError("The connection was interrupted. Please try again.", 0);
  }
  return state.result;
}
