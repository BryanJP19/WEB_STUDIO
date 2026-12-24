import { lazy, Suspense, useEffect, useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { isSupabaseConfigured } from '@/services/supabase'
import { aiStatus } from './aiApi'
import { clearChat, loadChat, saveChat, visitorId } from './chatStore'
import './chat.css'

const ChatPanel = lazy(() => import('./ChatPanel').then((m) => ({ default: m.ChatPanel })))

/**
 * Botón del asistente de ventas en la web pública. Solo aparece si la IA está
 * configurada y el asistente de ventas encendido: nunca un botón que no funciona.
 * Consulta el estado cuando el navegador está libre, para no frenar la carga.
 */
export function AiChatLauncher() {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let alive = true
    const run = () => { void aiStatus().then((s) => { if (alive) setEnabled(s.configured && s.agents.ventas) }) }
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    const t = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 4000 }) : window.setTimeout(run, 2500)
    return () => { alive = false; if (!w.requestIdleCallback) window.clearTimeout(t) }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!enabled) return null
  if (!open) {
    return (
      <button type="button" className="ai-launcher no-print" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Sparkles size={20} aria-hidden="true" /> <span>¿Dudas? Pregúntame</span>
      </button>
    )
  }
  const stored = loadChat()
  return (
    <section className="ai-window no-print" role="dialog" aria-modal="false" aria-labelledby="ai-window-title">
      <div className="ai-window__head">
        <div>
          <h2 id="ai-window-title">Asistente de Web Studio</h2>
          <p>Respuestas automáticas con IA · Precios orientativos</p>
        </div>
        <button type="button" className="ai-icon-btn" onClick={() => setOpen(false)} aria-label="Cerrar el asistente"><X size={18} /></button>
      </div>
      <Suspense fallback={<p className="ai-msg is-assistant">Cargando…</p>}>
        <ChatPanel
          agent="ventas"
          compact
          visitorId={visitorId()}
          initial={stored ? { conversationId: stored.conversationId, messages: stored.messages } : undefined}
          onChange={saveChat}
          onReset={clearChat}
          greeting="¡Hola! Soy el asistente de Web Studio. Te ayudo a elegir el servicio adecuado y a estimar el precio de tu página web."
          suggestions={['¿Cuánto cuesta una página web?', 'Necesito una tienda online', '¿Qué incluye el mantenimiento?']}
          note="Lo que escribes lo procesa Google Gemini para responderte. No compartas contraseñas ni datos de tarjetas. Más detalles en la política de privacidad."
        />
      </Suspense>
    </section>
  )
}
