// Asistentes de IA de Web Studio: ventas (web), soporte (portal) y panel.
//
// Secretos (Supabase → Edge Functions → Secrets):
//   GEMINI_API_KEY  clave de Google AI Studio
//   AI_MODEL        id exacto del modelo, copiado de AI Studio (por ejemplo, un modelo Flash)
//   ALLOWED_ORIGINS opcional: https://web-studio-pied-six.vercel.app
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
// Sin GEMINI_API_KEY o AI_MODEL responde { configured: false } y no llama a nadie.
import { makeHandler } from '../_shared/ai/http.ts'

const handle = makeHandler({
  SUPABASE_URL: Deno.env.get('SUPABASE_URL') ?? '',
  SUPABASE_ANON_KEY: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  GEMINI_API_KEY: Deno.env.get('GEMINI_API_KEY'),
  AI_MODEL: Deno.env.get('AI_MODEL'),
  ALLOWED_ORIGINS: Deno.env.get('ALLOWED_ORIGINS'),
})

Deno.serve(handle)
