import { FunctionsHttpError } from '@supabase/supabase-js'
import { getSupabase } from '@/services/supabase'

export type AiAgent = 'ventas' | 'soporte' | 'panel'
export interface AiStatus { configured: boolean; agents: Record<AiAgent, boolean> }
export interface AiReply { conversation_id: string; reply: string; lead_created?: boolean; ticket_created?: boolean }

const OFF: AiStatus = { configured: false, agents: { ventas: false, soporte: false, panel: false } }

/** ¿Está configurada la IA y qué asistentes están encendidos? Nunca lanza: si falla, todo apagado. */
export async function aiStatus(): Promise<AiStatus> {
  try {
    const sb = await getSupabase()
    const { data, error } = await sb.functions.invoke<AiStatus>('ai-chat', { method: 'GET' })
    return error || !data?.agents ? OFF : { configured: Boolean(data.configured), agents: { ...OFF.agents, ...data.agents } }
  } catch {
    return OFF
  }
}

/** Envía un mensaje. Lanza un Error con el motivo legible (límite, permiso, IA no disponible…). */
export async function aiSend(input: { agent: AiAgent; message: string; conversationId?: string | null; visitorId?: string }): Promise<AiReply> {
  const sb = await getSupabase()
  const { data, error } = await sb.functions.invoke<AiReply>('ai-chat', {
    body: { agent: input.agent, message: input.message, conversation_id: input.conversationId ?? undefined, visitor_id: input.visitorId },
  })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await (error.context as Response).json().catch(() => null) as { error?: string } | null
      throw new Error(detail?.error ?? 'El asistente no pudo responder.')
    }
    throw new Error('No se pudo contactar al asistente. Revisa tu conexión.')
  }
  if (!data?.reply) throw new Error('El asistente no pudo responder.')
  return data
}
