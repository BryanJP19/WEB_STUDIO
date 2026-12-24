/**
 * Memoria local del chat público (un navegador = un visitante). Todo con
 * try/catch: el almacenamiento puede no estar disponible (modo privado, iframes).
 */
export interface StoredMessage { role: 'user' | 'assistant'; content: string }
interface Stored { conversationId: string | null; messages: StoredMessage[]; savedAt: number }

const VISITOR_KEY = 'ws-ai-visitor'
const CHAT_KEY = 'ws-ai-chat'
const TTL = 24 * 60 * 60 * 1000

export function visitorId(): string {
  try {
    const v = localStorage.getItem(VISITOR_KEY)
    if (v && /^[0-9a-f-]{36}$/i.test(v)) return v
    const id = crypto.randomUUID()
    localStorage.setItem(VISITOR_KEY, id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

export function loadChat(now = Date.now()): Stored | null {
  try {
    const raw = localStorage.getItem(CHAT_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Stored
    if (!Array.isArray(s.messages) || now - s.savedAt > TTL) return null
    return s
  } catch {
    return null
  }
}

export function saveChat(conversationId: string | null, messages: StoredMessage[]) {
  try { localStorage.setItem(CHAT_KEY, JSON.stringify({ conversationId, messages: messages.slice(-40), savedAt: Date.now() })) } catch { /* sin almacenamiento */ }
}

export function clearChat() {
  try { localStorage.removeItem(CHAT_KEY) } catch { /* sin almacenamiento */ }
}
