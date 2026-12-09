import { getSupabase, isSupabaseConfigured } from './supabase'

export type LeadSource = 'cotizador' | 'contacto' | 'plantilla'

export interface LeadInput {
  source: LeadSource
  name: string
  phone: string
  email?: string
  business_type?: string
  message?: string
  estimate_min?: number
  estimate_max?: number
  payload?: Record<string, unknown>
  /** Identificador único por envío: evita registros duplicados si se reintenta */
  request_id: string
}

export type LeadResult = { stored: true } | { stored: false; reason: 'not-configured' | 'error'; message?: string }

/**
 * Registra un prospecto en Supabase (tabla `leads`). Si el backend no está configurado
 * NO simula nada: devuelve `stored: false` y la interfaz ofrece WhatsApp como canal.
 */
export async function submitLead(input: LeadInput): Promise<LeadResult> {
  if (!isSupabaseConfigured) return { stored: false, reason: 'not-configured' }
  try {
    const sb = await getSupabase()
    const { error } = await sb.from('leads').insert(input)
    // 23505 = ya existe ese request_id: el envío anterior sí se guardó
    if (error && error.code !== '23505') return { stored: false, reason: 'error', message: error.message }
    return { stored: true }
  } catch (e) {
    return { stored: false, reason: 'error', message: e instanceof Error ? e.message : 'Error desconocido' }
  }
}

export const newRequestId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
