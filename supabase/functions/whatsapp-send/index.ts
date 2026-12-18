// Envío de respuestas de WhatsApp desde el panel.
//
//   GET  → { configured } : si hay token y número configurados (no revela nada más)
//   POST { conversation_id, body } con la sesión del usuario:
//     1. public.wa_queue_reply() con SU sesión: la base valida el permiso
//        whatsapp.editar y la ventana de 24 h, y deja el mensaje «pendiente».
//     2. Se envía a la Graph API con el token (que nunca sale de aquí).
//     3. public.wa_mark_result() con la service key: «enviado» o «fallido» con el motivo.
//
// Secretos: WA_ACCESS_TOKEN (token permanente de un usuario del sistema),
// WA_PHONE_NUMBER_ID, opcional WA_GRAPH_VERSION y ALLOWED_ORIGINS (separados por coma).
import { graphError, sendConfig, textMessage } from '../_shared/whatsapp.ts'

const env = (k: string) => Deno.env.get(k)
const SUPABASE_URL = env('SUPABASE_URL') ?? ''

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const allowed = (env('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return {
    'access-control-allow-origin': allowed.length === 0 || allowed.includes(origin) ? origin || '*' : allowed[0]!,
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    vary: 'origin',
  }
}

const json = (req: Request, status: number, data: unknown) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors(req), 'content-type': 'application/json' } })

async function rpc(name: string, args: unknown, bearer: string, apikey: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey, authorization: `Bearer ${bearer}` },
    body: JSON.stringify(args),
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  const config = sendConfig(env)
  if (req.method === 'GET') return json(req, 200, { configured: config != null })
  if (req.method !== 'POST') return json(req, 405, { error: 'Método no permitido' })
  if (!config) return json(req, 503, { error: 'WhatsApp Cloud API no está configurado todavía.' })

  const userJwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const anonKey = env('SUPABASE_ANON_KEY') ?? ''
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!userJwt || userJwt === anonKey) return json(req, 401, { error: 'Inicia sesión para responder.' })

  let input: { conversation_id?: unknown; body?: unknown }
  try { input = await req.json() } catch { return json(req, 400, { error: 'Solicitud no válida' }) }
  if (typeof input.conversation_id !== 'string' || typeof input.body !== 'string') {
    return json(req, 400, { error: 'Faltan la conversación o el mensaje' })
  }

  // 1. Validación y registro con la sesión del usuario
  const queued = await rpc('wa_queue_reply', { p_conversation: input.conversation_id, p_body: input.body }, userJwt, anonKey)
  if (!queued.ok) {
    const message = (queued.data as { message?: string } | null)?.message ?? 'No se pudo preparar el mensaje'
    return json(req, queued.status === 401 ? 401 : 400, { error: message })
  }
  const msg = queued.data as { id: string; to: string; body: string }

  // 2. Envío a Meta
  let error: string | null = null
  let waId: string | null = null
  try {
    const res = await fetch(`https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.token}` },
      body: JSON.stringify(textMessage(msg.to, msg.body)),
      signal: AbortSignal.timeout(15_000),
    })
    const data = await res.json().catch(() => null)
    waId = (data as { messages?: { id?: string }[] } | null)?.messages?.[0]?.id ?? null
    if (!res.ok || !waId) error = graphError(res.status, data)
  } catch (e) {
    console.error('whatsapp-send: sin respuesta de Meta', e)
    error = 'WhatsApp no respondió a tiempo. Revisa en el teléfono si el mensaje llegó antes de reenviarlo.'
  }

  // 3. Resultado
  const marked = await rpc('wa_mark_result', { p_id: msg.id, p_wa_message_id: waId, p_error: error }, serviceKey, serviceKey)
  if (!marked.ok) console.error('whatsapp-send: wa_mark_result falló', marked.status, marked.data)
  return error ? json(req, 502, { error, id: msg.id }) : json(req, 200, { id: msg.id, status: 'enviado' })
})
