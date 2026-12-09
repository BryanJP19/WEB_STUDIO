import type { SupabaseClient } from '@supabase/supabase-js'
import { env, isSupabaseConfigured } from '@/config/env'

let client: Promise<SupabaseClient> | null = null

/**
 * Cliente de Supabase cargado bajo demanda (no pesa en la web pública hasta que se usa).
 * Usa SOLO la clave anon/publishable. La clave service_role jamás debe estar en el navegador.
 */
export function getSupabase(): Promise<SupabaseClient> {
  if (!isSupabaseConfigured) return Promise.reject(new Error('Supabase no está configurado (faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY).'))
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(env.supabaseUrl!, env.supabaseAnonKey!, { auth: { persistSession: true, autoRefreshToken: true } }),
  )
  return client
}

export { isSupabaseConfigured }
