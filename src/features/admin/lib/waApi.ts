import { FunctionsHttpError } from '@supabase/supabase-js'
import { getSupabase } from '@/services/supabase'

/**
 * Estado de la conexión con WhatsApp Cloud API, según la Edge Function whatsapp-send:
 *   conectado      → tiene token y número; se puede responder desde el panel
 *   sin_configurar → la función existe pero faltan los secretos de Meta
 *   sin_funcion    → la función no está desplegada (o no responde)
 */
export type WaConnection = 'conectado' | 'sin_configurar' | 'sin_funcion'

export async function waConnection(): Promise<WaConnection> {
  try {
    const sb = await getSupabase()
    const { data, error } = await sb.functions.invoke<{ configured?: boolean }>('whatsapp-send', { method: 'GET' })
    if (error || !data) return 'sin_funcion'
    return data.configured ? 'conectado' : 'sin_configurar'
  } catch {
    return 'sin_funcion'
  }
}

/** Envía una respuesta. Lanza un Error con el motivo legible (permiso, ventana de 24 h, Meta…). */
export async function waSend(conversationId: string, body: string): Promise<void> {
  const sb = await getSupabase()
  const { error } = await sb.functions.invoke('whatsapp-send', { body: { conversation_id: conversationId, body } })
  if (!error) return
  if (error instanceof FunctionsHttpError) {
    const detail = await (error.context as Response).json().catch(() => null) as { error?: string } | null
    throw new Error(detail?.error ?? 'No se pudo enviar el mensaje')
  }
  throw new Error('No se pudo contactar el servicio de WhatsApp. Revisa tu conexión.')
}
