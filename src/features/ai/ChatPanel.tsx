import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Loader2, RotateCcw, Send } from 'lucide-react'
import { aiSend, type AiAgent } from './aiApi'
import type { StoredMessage } from './chatStore'
import './chat.css'

interface ChatPanelProps {
  agent: AiAgent
  /** Saludo inicial fijo (no lo escribe la IA) */
  greeting: string
  /** Preguntas sugeridas para empezar */
  suggestions?: string[]
  /** Aviso de privacidad bajo la caja de texto */
  note?: string
  visitorId?: string
  initial?: { conversationId: string | null; messages: StoredMessage[] }
  onChange?: (conversationId: string | null, messages: StoredMessage[]) => void
  onReset?: () => void
  onEvent?: (e: { leadCreated?: boolean; ticketCreated?: boolean }) => void
  compact?: boolean
}

/** Conversación con un asistente de IA. Las respuestas se muestran como texto, sin HTML. */
export function ChatPanel({ agent, greeting, suggestions = [], note, visitorId, initial, onChange, onReset, onEvent, compact }: ChatPanelProps) {
  const [messages, setMessages] = useState<StoredMessage[]>(initial?.messages ?? [])
  const [conversationId, setConversationId] = useState<string | null>(initial?.conversationId ?? null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputId = useId()

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [messages.length, busy])

  const send = async (raw: string) => {
    const message = raw.trim()
    if (!message || busy) return
    const next: StoredMessage[] = [...messages, { role: 'user', content: message }]
    setMessages(next); setText(''); setError(null); setBusy(true)
    try {
      const r = await aiSend({ agent, message, conversationId, visitorId })
      const done: StoredMessage[] = [...next, { role: 'assistant', content: r.reply }]
      setMessages(done); setConversationId(r.conversation_id)
      onChange?.(r.conversation_id, done)
      if (r.lead_created || r.ticket_created) onEvent?.({ leadCreated: r.lead_created, ticketCreated: r.ticket_created })
    } catch (e) {
      setMessages(messages); setText(message)
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(text) }
  }
  const reset = () => {
    setMessages([]); setConversationId(null); setError(null); setText('')
    onChange?.(null, []); onReset?.()
  }

  return (
    <div className={`ai-chat${compact ? ' ai-chat--compact' : ''}`}>
      <div className="ai-chat__log" role="log" aria-live="polite" aria-label="Conversación con el asistente">
        <p className="ai-msg is-assistant">{greeting}</p>
        {messages.length === 0 && suggestions.length > 0 && (
          <div className="ai-chat__suggestions">
            {suggestions.map((s) => <button key={s} type="button" className="ai-chip" onClick={() => void send(s)} disabled={busy}>{s}</button>)}
          </div>
        )}
        {messages.map((m, i) => <p key={i} data-i18n-skip="" className={`ai-msg ${m.role === 'user' ? 'is-user' : 'is-assistant'}`}>{m.content}</p>)}
        {busy && <p className="ai-msg is-assistant ai-msg--typing"><Loader2 size={14} className="ai-spin" aria-hidden="true" /> Pensando…</p>}
        <div ref={endRef} />
      </div>
      {error && <p className="ai-chat__error" role="alert">{error}</p>}
      <form className="ai-chat__form" onSubmit={(e) => { e.preventDefault(); void send(text) }}>
        <label htmlFor={inputId} className="sr-only">Escribe tu mensaje</label>
        <textarea id={inputId} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
          placeholder="Escribe tu pregunta…" disabled={busy} />
        <div className="ai-chat__actions">
          {messages.length > 0 && <button type="button" className="ai-icon-btn" onClick={reset} title="Nueva conversación" aria-label="Nueva conversación" disabled={busy}><RotateCcw size={16} /></button>}
          <button type="submit" className="ai-send" disabled={busy || !text.trim()} aria-label="Enviar"><Send size={16} aria-hidden="true" /> <span>Enviar</span></button>
        </div>
      </form>
      {note && <p className="ai-chat__note">{note}</p>}
    </div>
  )
}
