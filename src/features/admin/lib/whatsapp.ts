/**
 * Bandeja de WhatsApp: ventana de 24 h, formato de números y orden.
 * La regla de la ventana la aplica la base (wa_queue_reply); aquí solo se presenta.
 * Probado en whatsapp.test.ts.
 */
import { shortDuration } from './tickets'

export const WINDOW_MS = 24 * 60 * 60 * 1000

export interface WaWindow { open: boolean; closesAt: number | null; label: string }

/** WhatsApp solo deja escribir texto libre hasta 24 h después del último mensaje del cliente */
export function replyWindow(lastInboundAt: string | null, now = Date.now()): WaWindow {
  if (!lastInboundAt) return { open: false, closesAt: null, label: 'El cliente no ha escrito' }
  const closesAt = new Date(lastInboundAt).getTime() + WINDOW_MS
  return closesAt > now
    ? { open: true, closesAt, label: `Puedes responder durante ${shortDuration(closesAt - now)}` }
    : { open: false, closesAt, label: `Ventana cerrada hace ${shortDuration(now - closesAt)}` }
}

/** 18095551234 → +1 (809) 555-1234; otros países, +<dígitos> */
export function formatWaPhone(waId: string): string {
  const d = waId.replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('1')) return `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`
  return d ? `+${d}` : ''
}

export interface WaConversationLike {
  status: string; unread: number; last_message_at: string | null
}

/** Sin leer primero; luego lo más reciente */
export function sortConversations<T extends WaConversationLike>(rows: T[]): T[] {
  return [...rows].sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0)
    || (b.last_message_at ?? '').localeCompare(a.last_message_at ?? ''))
}

/** ¿El cliente escribió y nadie le ha respondido todavía? */
export const isUnanswered = (c: { last_inbound_at: string | null; last_outbound_at: string | null }) =>
  !!c.last_inbound_at && (!c.last_outbound_at || c.last_outbound_at < c.last_inbound_at)
