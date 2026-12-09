/**
 * Variables de entorno PÚBLICAS (prefijo VITE_). Nunca pongas aquí claves secretas:
 * todo lo que empieza por VITE_ termina dentro del JavaScript que descarga el navegador.
 * La clave anon/publishable de Supabase es pública por diseño: la seguridad la dan las políticas RLS.
 */
const read = (key: string) => {
  const v = (import.meta.env[key] as string | undefined)?.trim()
  return v ? v : undefined
}

export const env = {
  supabaseUrl: read('VITE_SUPABASE_URL'),
  supabaseAnonKey: read('VITE_SUPABASE_ANON_KEY'),
  gaMeasurementId: read('VITE_GA_MEASUREMENT_ID'),
  gscVerification: read('VITE_GSC_VERIFICATION'),
  siteUrl: read('VITE_SITE_URL'),
}

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey)
