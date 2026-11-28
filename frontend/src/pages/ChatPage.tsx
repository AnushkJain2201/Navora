import { useState, useEffect, useRef, FormEvent } from "react"
import { toast } from "sonner"
import { useAuth } from "../context/AuthContext"
import {
  askQuestion, getChatSessions, getSessionMessages, renameSession, deleteSession,
  ChatSessionSummary, ChatMessage,
} from "../api/chatApi"
import { notifyError } from "../api/http"
import { MarkdownMessage } from "../components/MarkdownMessage"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Layout } from "../components/Layout"

export default function ChatPage() {
  const { token } = useAuth()

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState("")

  const messagesContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (token) loadSessions()
  }, [token])

  useEffect(() => {
    const container = messagesContainerRef.current
    if (!container) return
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" })
  }, [messages, loading])

  async function loadSessions() {
    if (!token) return
    try {
      setSessions(await getChatSessions(token))
    } catch (err) {
      notifyError(err, "Could not load chat history.")
    }
  }

  async function openSession(sessionId: string) {
    if (!token) return
    setActiveSessionId(sessionId)
    try {
      setMessages(await getSessionMessages(sessionId, token))
    } catch (err) {
      notifyError(err, "Could not load this conversation.")
    }
  }

  function startNewChat() {
    setActiveSessionId(null)
    setMessages([])
  }

  async function handleSend() {
    if (!token || !input.trim() || loading) return

    const question = input.trim()
    setInput("")

    const optimisticUserMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, optimisticUserMessage])
    setLoading(true)

    try {
      const response = await askQuestion(activeSessionId, question, token)

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.answer,
          createdAt: new Date().toISOString(),
        },
      ])

      if (!activeSessionId) {
        setActiveSessionId(response.sessionId)
        await loadSessions()
      }
    } catch (err) {
      // The backend rolled the failed exchange back, so undo it in the UI too
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMessage.id))
      setInput(question)
      notifyError(err)
    } finally {
      setLoading(false)
    }
  }

  function beginRename(session: ChatSessionSummary) {
    setRenamingId(session.id)
    setRenameValue(session.title ?? "")
  }

  async function commitRename(e: FormEvent<HTMLFormElement>, session: ChatSessionSummary) {
    e.preventDefault()
    if (!token) return

    const title = renameValue.trim()
    setRenamingId(null)
    if (!title || title === session.title) return

    try {
      const updated = await renameSession(session.id, title, token)
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? { ...s, title: updated.title } : s)))
    } catch (err) {
      notifyError(err)
    }
  }

  async function handleDelete(session: ChatSessionSummary) {
    if (!token) return
    const ok = window.confirm(`Delete "${session.title ?? "this conversation"}"? This can't be undone.`)
    if (!ok) return

    try {
      await deleteSession(session.id, token)
      setSessions((prev) => prev.filter((s) => s.id !== session.id))
      if (activeSessionId === session.id) startNewChat()
      toast.success("Conversation deleted")
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <Layout>
      <div className="mx-auto flex h-[calc(100vh-6rem)] max-w-5xl gap-6 px-8 py-8">
        {/* Session sidebar */}
        <aside className="w-64 flex-shrink-0 overflow-y-auto border-r pr-4">
          <Button onClick={startNewChat} className="mb-4 w-full">
            New chat
          </Button>
          <div className="flex flex-col gap-1">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`group rounded-md ${activeSessionId === session.id ? "bg-muted" : ""}`}
              >
                {renamingId === session.id ? (
                  <form onSubmit={(e) => commitRename(e, session)} className="flex flex-col gap-2 p-2">
                    <Input
                      autoFocus
                      value={renameValue}
                      maxLength={100}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => e.key === "Escape" && setRenamingId(null)}
                    />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm">Save</Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setRenamingId(null)}>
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
                    >
                      {session.title ?? "New conversation"}
                    </button>
                    <div className="flex gap-3 px-3 pb-1 text-xs text-muted-foreground sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      <button onClick={() => beginRename(session)} className="hover:underline">
                        Rename
                      </button>
                      <button onClick={() => handleDelete(session)} className="hover:text-destructive hover:underline">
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
          <div ref={messagesContainerRef} className="min-h-0 flex-1 overflow-y-auto pr-2">
            {messages.length === 0 && (
              <p className="mt-12 text-center text-muted-foreground">
                Ask about landmarks, history, or specific monuments in India and Egypt.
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
                    <MarkdownMessage content={message.content} />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="mb-4 flex justify-start">
                <div className="rounded-lg bg-muted px-4 py-2 text-sm text-muted-foreground">Thinking...</div>
              </div>
            )}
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
  )
}