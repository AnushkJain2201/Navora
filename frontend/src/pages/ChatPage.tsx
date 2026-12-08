import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import {
  streamQuestion,
  getChatSessions,
  getSessionMessages,
  renameSession,
  deleteSession,
  type ChatSessionSummary,
  type ChatMessage,
} from "../api/chatApi";
import { notifyError } from "../api/http";
import { Header } from "../components/Header";
import { LogoMark } from "../components/Logo";
import { MarkdownMessage } from "../components/MarkdownMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SIDEBAR_KEY = "navora_chat_sidebar";
const DESKTOP_QUERY_WIDTH = 768; // matches Tailwind's md breakpoint

const SUGGESTIONS = [
  "Who built the Taj Mahal, and why?",
  "Tell me about the Great Pyramid of Giza",
  "What was life like under Akbar?",
  "How was the Rosetta Stone decoded?",
];

/* ------------------------------ small icons ------------------------------ */

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className: "h-4 w-4",
};

const PanelLeftIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
  </svg>
);
const PlusIcon = () => (
  <svg {...iconProps}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const PencilIcon = () => (
  <svg {...iconProps}>
    <path d="M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17v3z" />
    <path d="M14.5 7.5l3 3" />
  </svg>
);
const TrashIcon = () => (
  <svg {...iconProps}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
  </svg>
);
const CheckIcon = () => (
  <svg {...iconProps}>
    <path d="M5 13l4 4L19 7" />
  </svg>
);
const CloseIcon = () => (
  <svg {...iconProps}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
const SendIcon = () => (
  <svg {...iconProps} className="h-5 w-5">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

interface IconButtonProps {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
  submit?: boolean;
  size?: "sm" | "md";
}

function IconButton({
  label,
  children,
  onClick,
  disabled,
  danger,
  submit,
  size = "sm",
}: IconButtonProps) {
  return (
    <button
      type={submit ? "submit" : "button"}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 disabled:pointer-events-none disabled:opacity-40 ${
        danger ? "hover:text-destructive" : "hover:text-foreground"
      } ${size === "md" ? "h-9 w-9" : "h-7 w-7"}`}
    >
      {children}
    </button>
  );
}

/* --------------------------------- page --------------------------------- */

function isDesktop() {
  return (
    typeof window !== "undefined" && window.innerWidth >= DESKTOP_QUERY_WIDTH
  );
}

export default function ChatPage() {
  const { token } = useAuth();

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (!isDesktop()) return false;
    try {
      return localStorage.getItem(SIDEBAR_KEY) !== "closed";
    } catch {
      return true;
    }
  });

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    if (token) loadSessions();
  }, [token]);

  // Keep the newest text in view while messages arrive
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (streamingId && !stickToBottomRef.current) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: streamingId ? "auto" : "smooth",
    });
  }, [messages, streamingId]);

  // Let the text box grow with its content, up to a limit
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  function handleScroll() {
    const c = messagesContainerRef.current;
    if (!c) return;
    stickToBottomRef.current =
      c.scrollHeight - c.scrollTop - c.clientHeight < 80;
  }

  function changeSidebar(open: boolean) {
    setSidebarOpen(open);
    if (isDesktop()) {
      try {
        localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed");
      } catch {
        // storage unavailable, the preference just won't be remembered
      }
    }
  }

  function closeSidebarOnMobile() {
    if (!isDesktop()) setSidebarOpen(false);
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
    closeSidebarOnMobile();
    stickToBottomRef.current = true;
    try {
      setMessages(await getSessionMessages(sessionId, token));
    } catch (err) {
      notifyError(err, "Could not load this conversation.");
    }
  }

  function startNewChat() {
    setActiveSessionId(null);
    setMessages([]);
    closeSidebarOnMobile();
    textareaRef.current?.focus();
  }

  async function handleSend(text?: string) {
    const question = (text ?? input).trim();
    if (!token || !question || loading) return;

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
        (piece) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + piece } : m,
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
      textareaRef.current?.focus();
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

  const activeTitle =
    sessions.find((s) => s.id === activeSessionId)?.title ?? "New chat";

  return (
    <div className="flex h-dvh flex-col bg-background">
      <Header />

      <div className="relative flex min-h-0 flex-1">
        {/* Dim the page behind the drawer on small screens */}
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close sidebar"
            className="fixed inset-0 z-20 bg-black/40 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          aria-label="Conversations"
          className={`fixed bottom-0 left-0 top-16 z-30 w-72 shrink-0 overflow-hidden border-r bg-card transition-all duration-300 motion-reduce:transition-none md:static md:z-auto ${
            sidebarOpen
              ? "visible translate-x-0 md:w-72"
              : "invisible -translate-x-full md:w-0 md:translate-x-0 md:border-r-0"
          }`}
        >
          <div className="flex h-full w-72 flex-col">
            <div className="flex items-center gap-2 p-3">
              <Button
                onClick={startNewChat}
                className="flex-1 justify-center gap-2"
              >
                <PlusIcon />
                New chat
              </Button>
              <div className="md:hidden">
                <IconButton
                  label="Close sidebar"
                  size="md"
                  onClick={() => setSidebarOpen(false)}
                >
                  <CloseIcon />
                </IconButton>
              </div>
            </div>

            <p className="px-4 pb-1 pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Conversations
            </p>

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
              {sessions.length === 0 && (
                <p className="px-3 py-4 text-sm text-muted-foreground">
                  No conversations yet.
                </p>
              )}

              {sessions.map((session) => {
                const active = activeSessionId === session.id;

                if (renamingId === session.id) {
                  return (
                    <form
                      key={session.id}
                      onSubmit={(e) => commitRename(e, session)}
                      className="flex items-center gap-1 px-1 py-1"
                    >
                      <Input
                        autoFocus
                        value={renameValue}
                        maxLength={100}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Escape" && setRenamingId(null)
                        }
                        className="h-8 min-w-0 flex-1 text-sm"
                      />
                      <IconButton label="Save name" submit>
                        <CheckIcon />
                      </IconButton>
                      <IconButton
                        label="Cancel"
                        onClick={() => setRenamingId(null)}
                      >
                        <CloseIcon />
                      </IconButton>
                    </form>
                  );
                }

                return (
                  <div
                    key={session.id}
                    className={`flex items-center gap-0.5 rounded-lg pr-1 ${
                      active ? "bg-muted" : "hover:bg-muted/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openSession(session.id)}
                      disabled={loading}
                      title={session.title ?? undefined}
                      className={`min-w-0 flex-1 truncate px-3 py-2 text-left text-sm disabled:opacity-60 ${
                        active ? "font-medium" : ""
                      }`}
                    >
                      {session.title ?? "New conversation"}
                    </button>
                    <IconButton
                      label="Rename conversation"
                      onClick={() => beginRename(session)}
                    >
                      <PencilIcon />
                    </IconButton>
                    <IconButton
                      label="Delete conversation"
                      danger
                      disabled={loading && active}
                      onClick={() => handleDelete(session)}
                    >
                      <TrashIcon />
                    </IconButton>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Conversation */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center gap-1 border-b px-2">
            <IconButton
              label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
              size="md"
              onClick={() => changeSidebar(!sidebarOpen)}
            >
              <PanelLeftIcon />
            </IconButton>
            <p className="min-w-0 flex-1 truncate px-2 text-sm font-medium">
              {activeTitle}
            </p>
            {!sidebarOpen && (
              <IconButton label="New chat" size="md" onClick={startNewChat}>
                <PlusIcon />
              </IconButton>
            )}
          </div>

          <div
            ref={messagesContainerRef}
            onScroll={handleScroll}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center pt-8 text-center sm:pt-16">
                  <LogoMark className="h-14 w-14" />
                  <h1 className="mt-5 font-display text-3xl font-semibold sm:text-4xl">
                    What would you like to explore?
                  </h1>
                  <p className="mt-2 max-w-md text-muted-foreground">
                    Ask about landmarks, rulers and dynasties across India and
                    Egypt.
                  </p>
                  <div className="mt-8 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                    {SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => handleSend(suggestion)}
                        disabled={loading}
                        className="rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-muted disabled:opacity-60"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {messages.map((message) =>
                    message.role === "user" ? (
                      <div key={message.id} className="flex justify-end">
                        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                          {message.content}
                        </div>
                      </div>
                    ) : (
                      <div key={message.id} className="flex gap-3">
                        <LogoMark className="mt-0.5 h-7 w-7 shrink-0" />
                        <div className="min-w-0 flex-1 text-sm">
                          {message.id === streamingId &&
                          message.content === "" ? (
                            <span className="animate-pulse text-muted-foreground">
                              Thinking...
                            </span>
                          ) : (
                            <MarkdownMessage
                              content={message.content}
                              streaming={message.id === streamingId}
                            />
                          )}
                          {message.sources && message.sources.length > 0 && (
                            <p className="mt-3 border-t pt-2 text-xs text-muted-foreground">
                              Landmarks mentioned: {message.sources.join(" · ")}
                            </p>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Message box */}
          <div className="shrink-0 bg-background px-4 pb-4 pt-2 sm:px-6">
            <div className="mx-auto w-full max-w-4xl">
              <div className="flex items-end gap-2 rounded-2xl border bg-card p-2 focus-within:ring-2 focus-within:ring-ring/40">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  maxLength={2000}
                  disabled={loading}
                  placeholder="Ask about a monument, a ruler, a dynasty..."
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  className="max-h-[200px] min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-60"
                />
                <button
                  type="button"
                  aria-label="Send message"
                  onClick={() => handleSend()}
                  disabled={loading || !input.trim()}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
                >
                  <SendIcon />
                </button>
              </div>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Enter to send, Shift+Enter for a new line. Navora can make
                mistakes, so check important details.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
