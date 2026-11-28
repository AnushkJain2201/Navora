import { useState, useEffect, useRef, FormEvent } from "react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import {
  streamQuestion,
  getChatSessions,
  getSessionMessages,
  renameSession,
  deleteSession,
  ChatSessionSummary,
  ChatMessage,
} from "../api/chatApi";
import { notifyError } from "../api/http";
import { MarkdownMessage } from "../components/MarkdownMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Layout } from "../components/Layout";

export default function ChatPage() {
  const { token } = useAuth();

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const [streamingId, setStreamingId] = useState<string | null>(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    if (token) loadSessions();
  }, [token]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (streamingId && !stickToBottomRef.current) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: streamingId ? "auto" : "smooth",
    });
  }, [messages, streamingId]);

  function handleScroll() {
    const c = messagesContainerRef.current;
    if (!c) return;
    stickToBottomRef.current =
      c.scrollHeight - c.scrollTop - c.clientHeight < 80;
  }

  async function loadSessions() {
    if (!token) return;
    try {
      setSessions(await getChatSessions(token));
    } catch (err) {
      notifyError(err, "Could not load chat history.");
    }
  }

  async function openSession(sessionId: string) {
    if (!token) return;
    setActiveSessionId(sessionId);
    try {
      setMessages(await getSessionMessages(sessionId, token));
    } catch (err) {
      notifyError(err, "Could not load this conversation.");
    }
  }

  function startNewChat() {
    setActiveSessionId(null);
    setMessages([]);
  }

  async function handleSend() {
    if (!token || !input.trim() || loading) return;

    const question = input.trim();
    setInput("");
    stickToBottomRef.current = true;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };
    const assistantId = crypto.randomUUID();
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      sources: [],
    };

    const wasNewChat = !activeSessionId;
    setMessages((prev) => [...prev, userMessage, assistantMessage]);
    setLoading(true);
    setStreamingId(assistantId);

    try {
      const result = await streamQuestion(
        activeSessionId,
        question,
        token,
        (text) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + text } : m,
            ),
          );
        },
      );

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, sources: result.sources } : m,
        ),
      );
      if (wasNewChat) {
        setActiveSessionId(result.sessionId);
        await loadSessions();
      }
    } catch (err) {
      // The backend discards an incomplete exchange, so undo it in the UI too
      setMessages((prev) =>
        prev.filter((m) => m.id !== userMessage.id && m.id !== assistantId),
      );
      setInput(question);
      notifyError(err);
    } finally {
      setLoading(false);
      setStreamingId(null);
    }
  }

  function beginRename(session: ChatSessionSummary) {
    setRenamingId(session.id);
    setRenameValue(session.title ?? "");
  }

  async function commitRename(
    e: FormEvent<HTMLFormElement>,
    session: ChatSessionSummary,
  ) {
    e.preventDefault();
    if (!token) return;

    const title = renameValue.trim();
    setRenamingId(null);
    if (!title || title === session.title) return;

    try {
      const updated = await renameSession(session.id, title, token);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === updated.id ? { ...s, title: updated.title } : s,
        ),
      );
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleDelete(session: ChatSessionSummary) {
    if (!token) return;
    const ok = window.confirm(
      `Delete "${session.title ?? "this conversation"}"? This can't be undone.`,
    );
    if (!ok) return;

    try {
      await deleteSession(session.id, token);
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      if (activeSessionId === session.id) startNewChat();
      toast.success("Conversation deleted");
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <Layout>
      <div className="mx-auto flex h-[calc(100vh-6rem)] max-w-5xl gap-6 px-8 py-8">
        {/* Session sidebar */}
        <aside className="w-64 flex-shrink-0 overflow-y-auto border-r pr-4">
          <Button
            onClick={startNewChat}
            className="mb-4 w-full"
            disabled={loading}
          >
            New chat
          </Button>
          <div className="flex flex-col gap-1">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`group rounded-md ${activeSessionId === session.id ? "bg-muted" : ""}`}
              >
                {renamingId === session.id ? (
                  <form
                    onSubmit={(e) => commitRename(e, session)}
                    className="flex flex-col gap-2 p-2"
                  >
                    <Input
                      autoFocus
                      value={renameValue}
                      maxLength={100}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Escape" && setRenamingId(null)
                      }
                    />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm">
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setRenamingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button
                      onClick={() => openSession(session.id)}
                      className={`block w-full truncate rounded-md px-3 py-2 text-left text-sm hover:bg-muted ${
                        activeSessionId === session.id ? "font-medium" : ""
                      }`}
                      disabled={loading}
                    >
                      {session.title ?? "New conversation"}
                    </button>
                    <div className="flex gap-3 px-3 pb-1 text-xs text-muted-foreground sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      <button
                        onClick={() => beginRename(session)}
                        className="hover:underline"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => handleDelete(session)}
                        className="hover:text-destructive hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* Message thread */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            ref={messagesContainerRef}
            className="min-h-0 flex-1 overflow-y-auto pr-2"
            onScroll={handleScroll}
          >
            {messages.length === 0 && (
              <p className="mt-12 text-center text-muted-foreground">
                Ask about landmarks, history, or specific monuments in India and
                Egypt.
              </p>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={`mb-4 flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role === "user" ? (
                  <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
                    {message.content}
                  </div>
                ) : (
                  <div className="max-w-[85%] rounded-lg bg-muted px-4 py-3 text-sm">
                    {message.id === streamingId && message.content === "" ? (
                      <span className="text-muted-foreground">Thinking...</span>
                    ) : (
                      <MarkdownMessage
                        content={message.content}
                        streaming={message.id === streamingId}
                      />
                    )}
                    {message.sources && message.sources.length > 0 && (
                      <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">
                        Landmarks mentioned: {message.sources.join(" · ")}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask something..."
              disabled={loading}
            />
            <Button onClick={handleSend} disabled={loading || !input.trim()}>
              Send
            </Button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
