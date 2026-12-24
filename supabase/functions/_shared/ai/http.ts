/**
 * Lógica HTTP de la Edge Function ai-chat, separada de Deno para poder probarla.
 *
 *   GET  → { configured, agents: { ventas, soporte, panel } }
 *   POST { agent, message, conversation_id?, visitor_id? }
 *        → { conversation_id, reply, lead_created?, ticket_created? }
 */
import { agentSetup, systemPrompt, type AgentCode, type LeadInput } from './agents.ts'
import { geminiProvider, ProviderError, type AIProvider } from './gemini.ts'
import { runAgent } from './loop.ts'

export interface Env {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SUPABASE_SERVICE_ROLE_KEY: string
  GEMINI_API_KEY?: string
  AI_MODEL?: string
  ALLOWED_ORIGINS?: string
}

const AGENTS: AgentCode[] = ['ventas', 'soporte', 'panel']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const LIMIT_MESSAGES: Record<string, string> = {
  AI_DISABLED: 'Este asistente no está activo en este momento.',
  AI_DAILY_LIMIT: 'El asistente llegó a su límite de hoy. Escríbenos por WhatsApp y te atendemos.',
  AI_VISITOR_LIMIT: 'Llegaste al límite de preguntas por hoy. Escríbenos por WhatsApp y seguimos.',
  AI_CONVERSATION_LIMIT: 'Esta conversación es muy larga. Empieza una nueva para seguir.',
}

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const todayDR = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

export function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return {
    'access-control-allow-origin': allowed.length === 0 || allowed.includes(origin) ? origin || '*' : allowed[0]!,
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    vary: 'origin',
  }
}

export function makeHandler(env: Env, deps: { fetchImpl?: typeof fetch; provider?: AIProvider } = {}) {
  const f = deps.fetchImpl ?? fetch
  const configured = Boolean(env.GEMINI_API_KEY?.trim() && env.AI_MODEL?.trim())
  const provider = deps.provider ?? (configured ? geminiProvider({ apiKey: env.GEMINI_API_KEY!.trim(), model: env.AI_MODEL!.trim(), fetchImpl: f }) : null)

  async function call(path: string, init: { method?: string; body?: unknown; token: string; apikey?: string }) {
    const res = await f(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      method: init.method ?? 'GET',
      headers: { 'content-type': 'application/json', apikey: init.apikey ?? env.SUPABASE_ANON_KEY, authorization: `Bearer ${init.token}` },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const msg = (data as { message?: string } | null)?.message ?? `Error ${res.status}`
      throw Object.assign(new Error(msg), { status: res.status })
    }
    return data
  }
  const service = (name: string, args: Record<string, unknown>) =>
    call(`rpc/${name}`, { method: 'POST', body: args, token: env.SUPABASE_SERVICE_ROLE_KEY, apikey: env.SUPABASE_SERVICE_ROLE_KEY })

  return async function handle(req: Request): Promise<Response> {
    const json = (status: number, data: unknown) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors(req, env), 'content-type': 'application/json' } })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) })

    if (req.method === 'GET') {
      let agents: Record<string, boolean> = {}
      try { agents = await call('rpc/ai_public_status', { method: 'POST', body: {}, token: env.SUPABASE_ANON_KEY }) as Record<string, boolean> } catch { /* sin datos */ }
      return json(200, { configured, agents: Object.fromEntries(AGENTS.map((a) => [a, configured && agents[a] === true])) })
    }
    if (req.method !== 'POST') return json(405, { error: 'Método no permitido' })
    if (!provider) return json(503, { error: 'El asistente de IA todavía no está configurado.' })

    let input: { agent?: unknown; message?: unknown; conversation_id?: unknown; visitor_id?: unknown }
    try { input = await req.json() } catch { return json(400, { error: 'Solicitud no válida' }) }
    const agent = AGENTS.find((a) => a === input.agent)
    const message = typeof input.message === 'string' ? input.message.trim() : ''
    if (!agent) return json(400, { error: 'Asistente no válido' })
    if (!message || message.length > 2000) return json(400, { error: 'Escribe tu mensaje (máximo 2 000 caracteres).' })
    const conversationId = typeof input.conversation_id === 'string' && UUID.test(input.conversation_id) ? input.conversation_id : null

    // Identidad de quien pregunta
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    let userId: string | null = null
    let clientId: string | null = null
    let visitorHash: string | null = null
    if (agent === 'ventas') {
      const visitor = typeof input.visitor_id === 'string' && UUID.test(input.visitor_id) ? input.visitor_id : null
      if (!visitor) return json(400, { error: 'Falta el identificador del visitante' })
      visitorHash = await sha256(`v:${visitor}`)
    } else {
      if (!token || token === env.SUPABASE_ANON_KEY) return json(401, { error: 'Inicia sesión para usar el asistente.' })
      const u = await f(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}` } })
      const user = await u.json().catch(() => null) as { id?: string } | null
      if (!u.ok || !user?.id) return json(401, { error: 'Tu sesión venció. Vuelve a iniciar sesión.' })
      userId = user.id
      try {
        if (agent === 'panel') {
          const can = await call('rpc/has_permission', { method: 'POST', body: { p_code: 'ia.ver' }, token })
          if (can !== true) return json(403, { error: 'Tu rol no tiene acceso al asistente.' })
        } else {
          clientId = await call('rpc/my_client_id', { method: 'POST', body: {}, token }) as string | null
          if (!clientId) return json(403, { error: 'El asistente es solo para clientes con acceso al portal.' })
        }
      } catch {
        return json(403, { error: 'No se pudo comprobar tu acceso.' })
      }
    }
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'sin-ip'
    const ipHash = await sha256(`ip:${ip}:${todayDR()}`)

    // Abrir o continuar la conversación (límites en la base)
    let begun: { conversation_id: string; instructions: string | null; history: { role: 'user' | 'assistant'; content: string }[] }
    try {
      begun = await service('ai_begin', {
        p_agent: agent, p_conversation: conversationId, p_user: userId, p_client: clientId,
        p_visitor_hash: visitorHash, p_ip_hash: ipHash, p_message: message,
      }) as typeof begun
    } catch (e) {
      const msg = (e as Error).message
      const key = Object.keys(LIMIT_MESSAGES).find((k) => msg.includes(k))
      if (key) return json(key === 'AI_DISABLED' ? 403 : 429, { error: LIMIT_MESSAGES[key], code: key })
      return json(400, { error: msg.includes('no encontrada') ? 'La conversación no existe. Empieza una nueva.' : msg })
    }

    let leadCreated = false
    let ticketCreated = false
    const ctx = {
      today: todayDR(),
      rest: (path: string) => call(path, { token: agent === 'ventas' ? env.SUPABASE_ANON_KEY : token }),
      rpc: (name: string, args: Record<string, unknown> = {}) =>
        call(`rpc/${name}`, { method: 'POST', body: args, token: agent === 'ventas' ? env.SUPABASE_ANON_KEY : token }),
      createLead: agent === 'ventas' ? async (l: LeadInput) => {
        const id = await service('ai_create_lead', {
          p_conversation: begun.conversation_id, p_name: l.name, p_phone: l.phone, p_email: l.email ?? null,
          p_message: l.message ?? null, p_business_type: l.businessType ?? null,
          p_estimate_min: l.estimateMin ?? null, p_estimate_max: l.estimateMax ?? null, p_payload: l.payload ?? null,
        }) as string
        leadCreated = true
        return id
      } : undefined,
      linkTicket: agent === 'soporte' ? async (ticketId: string) => {
        await service('ai_link_ticket', { p_conversation: begun.conversation_id, p_ticket: ticketId })
        ticketCreated = true
      } : undefined,
    }

    const { tools, execute } = agentSetup(agent, ctx, userId ?? '')
    try {
      const run = await runAgent({
        provider, tools, execute,
        system: systemPrompt(agent, { today: ctx.today, notes: begun.instructions }),
        history: begun.history,
      })
      await service('ai_finish', {
        p_conversation: begun.conversation_id, p_reply: run.reply, p_tools: run.tools,
        p_tokens_in: run.tokensIn, p_tokens_out: run.tokensOut, p_logs: run.logs,
      })
      return json(200, { conversation_id: begun.conversation_id, reply: run.reply, lead_created: leadCreated, ticket_created: ticketCreated })
    } catch (e) {
      const friendly = e instanceof ProviderError
        ? (e.kind === 'limit' ? 'El asistente está muy ocupado ahora mismo. Inténtalo en unos minutos o escríbenos por WhatsApp.'
          : e.kind === 'blocked' ? 'No puedo responder a ese mensaje. ¿Puedes reformularlo?'
          : 'El asistente no está disponible ahora mismo. Inténtalo más tarde.')
        : 'El asistente no está disponible ahora mismo. Inténtalo más tarde.'
      console.error('ai-chat:', e instanceof Error ? e.message : e)
      await service('ai_finish', {
        p_conversation: begun.conversation_id, p_reply: `[sin respuesta: ${e instanceof ProviderError ? e.kind : 'error'}]`,
        p_tools: [], p_tokens_in: 0, p_tokens_out: 0, p_logs: [],
      }).catch(() => undefined)
      return json(502, { error: friendly, conversation_id: begun.conversation_id })
    }
  }
}
