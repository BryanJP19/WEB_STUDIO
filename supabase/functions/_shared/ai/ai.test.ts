import { describe, expect, it, vi } from 'vitest'
import { calculateWith } from '../../../../src/features/quote/engine'
import { catalog } from '../catalog'
import { agentSetup, systemPrompt, type AgentContext } from './agents'
import { geminiProvider, ProviderError, type AIProvider, type GenerateResult } from './gemini'
import { runAgent } from './loop'
import { makeHandler, todayDR } from './http'

const text = (t: string): GenerateResult => ({ parts: [{ text: t }], text: t, calls: [], tokensIn: 10, tokensOut: 5 })
const call = (name: string, args: Record<string, unknown> = {}): GenerateResult =>
  ({ parts: [{ functionCall: { name, args }, thoughtSignature: 'sig' }], text: '', calls: [{ name, args }], tokensIn: 20, tokensOut: 3 })
const scripted = (...steps: GenerateResult[]) => {
  const generate = vi.fn(async () => steps.shift() ?? text('fin'))
  return { provider: { generate } as AIProvider, generate }
}
const ctx = (over: Partial<AgentContext> = {}): AgentContext => ({
  today: '2026-12-23', rest: vi.fn(async () => []), rpc: vi.fn(async () => null), ...over,
})

describe('runAgent', () => {
  it('ejecuta herramientas y devuelve la respuesta con consumo', async () => {
    const { provider, generate } = scripted(call('ver_servicios'), text('Tenemos tres paquetes.'))
    const execute = vi.fn(async () => ({ ok: 1 }))
    const r = await runAgent({ provider, system: 's', history: [{ role: 'user', content: 'precios' }], tools: [{ name: 'ver_servicios', description: 'x' }], execute })
    expect(r).toMatchObject({ reply: 'Tenemos tres paquetes.', tools: ['ver_servicios'], tokensIn: 30, tokensOut: 8 })
    // La segunda llamada lleva las partes del modelo tal cual (firma incluida) y la respuesta de la herramienta
    const contents = (generate.mock.calls[1] as unknown as [{ contents: { role: string; parts: Record<string, unknown>[] }[] }])[0].contents
    expect(contents[1]).toEqual({ role: 'model', parts: [{ functionCall: { name: 'ver_servicios', args: {} }, thoughtSignature: 'sig' }] })
    expect(contents[2]!.parts[0]).toEqual({ functionResponse: { name: 'ver_servicios', response: { result: { ok: 1 } } } })
  })
  it('una herramienta no permitida no se ejecuta', async () => {
    const { provider } = scripted(call('borrar_todo'), text('No puedo.'))
    const execute = vi.fn()
    const r = await runAgent({ provider, system: 's', history: [{ role: 'user', content: 'x' }], tools: [{ name: 'ver_servicios', description: 'x' }], execute })
    expect(execute).not.toHaveBeenCalled()
    expect(r.logs[0]).toMatchObject({ tool: 'borrar_todo', ok: false })
  })
  it('el error de una herramienta llega a la IA como error, sin romper', async () => {
    const { provider } = scripted(call('t'), text('No tengo ese dato.'))
    const r = await runAgent({ provider, system: 's', history: [{ role: 'user', content: 'x' }], tools: [{ name: 't', description: 'x' }], execute: async () => { throw new Error('sin permiso') } })
    expect(r.reply).toBe('No tengo ese dato.')
    expect(r.logs[0]).toMatchObject({ ok: false, error: 'sin permiso' })
  })
  it('corta a los 5 pasos: el último sin herramientas', async () => {
    const { provider, generate } = scripted(call('t'), call('t'), call('t'), call('t'), text('Resumen'))
    const r = await runAgent({ provider, system: 's', history: [{ role: 'user', content: 'x' }], tools: [{ name: 't', description: 'x' }], execute: async () => 1 })
    expect(generate).toHaveBeenCalledTimes(5)
    expect((generate.mock.calls[4] as unknown as [{ tools: unknown[] }])[0].tools).toEqual([])
    expect(r.reply).toBe('Resumen')
  })
})

describe('asistente de ventas', () => {
  it('estima con el mismo motor que el cotizador', async () => {
    const { execute } = agentSetup('ventas', ctx())
    const r = await execute('estimar_precio', { tipo_proyecto: 'corporate', paginas: 8, extras: ['booking', 'inventado'], dominio: 'need' }) as { rango_estimado: { desde: number; hasta: number } }
    const expected = calculateWith(catalog, { projectType: 'corporate', pages: 8, sections: 0, addons: ['booking'], hosting: 'need', maintenance: 'none' })
    expect(r.rango_estimado).toEqual({ desde: expected.min, hasta: expected.max })
  })
  it('tipo de proyecto inventado: error', async () => {
    await expect(agentSetup('ventas', ctx()).execute('estimar_precio', { tipo_proyecto: 'cohete' })).rejects.toThrow('no válido')
  })
  it('la solicitud lleva la estimación del motor, no la que diga la IA', async () => {
    const createLead = vi.fn(async () => 'lead-1')
    const { execute } = agentSetup('ventas', ctx({ createLead }))
    await execute('estimar_precio', { tipo_proyecto: 'landing' })
    await execute('registrar_solicitud', { nombre: 'Ana', telefono: '809-555-1234', resumen: 'Landing', estimacion: 1 })
    expect(createLead).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ana', estimateMin: 4500, estimateMax: 5500 }))
  })
  it('sin teléfono no registra', async () => {
    await expect(agentSetup('ventas', ctx({ createLead: vi.fn() })).execute('registrar_solicitud', { nombre: 'Ana', telefono: '12', resumen: 'x' })).rejects.toThrow('teléfono')
  })
  it('las instrucciones prohíben inventar y añaden las notas del negocio', () => {
    const p = systemPrompt('ventas', { today: '2026-12-23', notes: 'Horario: L-V' })
    expect(p).toContain('Nunca inventas montos')
    expect(p).toContain('estimar_precio')
    expect(p).toContain('Horario: L-V')
  })
})

describe('asistente de soporte y del panel', () => {
  it('soporte valida identificadores antes de consultar', async () => {
    const rpc = vi.fn()
    await expect(agentSetup('soporte', ctx({ rpc })).execute('ver_factura', { id: 'factura-1' })).rejects.toThrow('identificador')
    expect(rpc).not.toHaveBeenCalled()
  })
  it('soporte crea la solicitud, la enlaza y devuelve su número', async () => {
    const id = '11111111-1111-1111-1111-111111111111'
    const rpc = vi.fn(async (name: string) => (name === 'portal_create_ticket' ? id : { number: 42 }))
    const linkTicket = vi.fn(async () => undefined)
    const r = await agentSetup('soporte', ctx({ rpc, linkTicket })).execute('crear_solicitud_soporte', { asunto: 'Cambiar foto', detalle: 'La del inicio', categoria: 'cambio' })
    expect(r).toEqual({ creada: true, numero: 42 })
    expect(linkTicket).toHaveBeenCalledWith(id)
  })
  it('panel limpia el texto de búsqueda (sin inyectar filtros)', async () => {
    const rest = vi.fn(async (_path: string) => [] as unknown)
    await agentSetup('panel', ctx({ rest })).execute('buscar_clientes', { texto: 'Ana),status.eq.x' })
    expect(rest.mock.calls[0]![0]).not.toContain('status.eq.x),')
    expect(decodeURIComponent(rest.mock.calls[0]![0])).toContain('*Ana  status eq x*')
  })
  it('panel: cliente sin acceso → «no encontrado», sin inventar', async () => {
    const r = await agentSetup('panel', ctx()).execute('ficha_cliente', { id: '11111111-1111-1111-1111-111111111111' })
    expect(r).toMatchObject({ encontrado: false })
  })
  it('panel: resumen de los últimos 30 días por defecto', async () => {
    const rpc = vi.fn(async () => ({ income: 5, monthly: [] }))
    const r = await agentSetup('panel', ctx({ rpc })).execute('resumen_negocio', {})
    expect(rpc).toHaveBeenCalledWith('dashboard_summary', { p_from: '2026-11-23', p_to: '2026-12-23' })
    expect(r).toEqual({ periodo: { desde: '2026-11-23', hasta: '2026-12-23' }, income: 5 })
  })
  it('tareas «solo mías» filtra por la persona', async () => {
    const rest = vi.fn(async (_path: string) => [] as unknown)
    await agentSetup('panel', ctx({ rest }), 'u-1').execute('tareas_pendientes', { solo_mias: true })
    expect(rest.mock.calls[0]![0]).toContain('assignee_id=eq.u-1')
  })
})

describe('proveedor Gemini', () => {
  const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
  it('envía la clave en la cabecera y lee texto, llamadas y tokens', async () => {
    const f = vi.fn(async () => ok({ candidates: [{ content: { parts: [{ text: 'Hola' }, { functionCall: { name: 'x', args: { a: 1 } } }] } }], usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 2 } }))
    const r = await geminiProvider({ apiKey: 'k', model: 'modelo-x', fetchImpl: f as unknown as typeof fetch }).generate({ system: 's', contents: [], tools: [] })
    expect(r).toMatchObject({ text: 'Hola', calls: [{ name: 'x', args: { a: 1 } }], tokensIn: 7, tokensOut: 2 })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/models/modelo-x:generateContent')
    expect(url).not.toContain('key=')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k')
  })
  it('traduce errores: límite, clave, modelo', async () => {
    const gen = (status: number) => geminiProvider({ apiKey: 'k', model: 'm', fetchImpl: (async () => ok({}, status)) as unknown as typeof fetch }).generate({ system: '', contents: [], tools: [] })
    await expect(gen(429)).rejects.toMatchObject({ kind: 'limit' })
    await expect(gen(403)).rejects.toMatchObject({ kind: 'auth' })
    await expect(gen(404)).rejects.toMatchObject({ kind: 'model' })
  })
})

describe('Edge Function ai-chat', () => {
  const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', GEMINI_API_KEY: 'k', AI_MODEL: 'm' }
  const VISITOR = '22222222-2222-2222-2222-222222222222'
  const CONV = '33333333-3333-3333-3333-333333333333'
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('https://fn/ai-chat', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } })
  function fakeDb(over: Record<string, (body: unknown) => Response> = {}) {
    const calls: { path: string; body: unknown; auth: string | null }[] = []
    const f = vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = url.replace(env.SUPABASE_URL, '')
      const body = init.body ? JSON.parse(init.body as string) : undefined
      calls.push({ path, body, auth: (init.headers as Record<string, string>)?.authorization ?? null })
      const name = path.split('/').pop()!
      if (over[name]) return over[name](body)
      if (name === 'ai_public_status') return new Response(JSON.stringify({ ventas: true, soporte: false, panel: true }))
      if (name === 'ai_begin') return new Response(JSON.stringify({ conversation_id: CONV, instructions: null, history: [{ role: 'user', content: body.p_message }] }))
      return new Response('null')
    })
    return { f: f as unknown as typeof fetch, calls }
  }

  it('GET sin clave de IA: no configurado y todo apagado', async () => {
    const { f } = fakeDb()
    const r = await makeHandler({ ...env, GEMINI_API_KEY: '' }, { fetchImpl: f })(new Request('https://fn/ai-chat'))
    expect(await r.json()).toEqual({ configured: false, agents: { ventas: false, soporte: false, panel: false } })
  })
  it('GET configurado: refleja qué asistentes están encendidos', async () => {
    const { f } = fakeDb()
    const r = await makeHandler(env, { fetchImpl: f, provider: scripted().provider })(new Request('https://fn/ai-chat'))
    expect((await r.json()).agents).toEqual({ ventas: true, soporte: false, panel: true })
  })
  it('POST sin configurar: 503 sin llamar a nadie', async () => {
    const { f } = fakeDb()
    const r = await makeHandler({ ...env, AI_MODEL: '' }, { fetchImpl: f })(post({ agent: 'ventas', message: 'hola', visitor_id: VISITOR }))
    expect(r.status).toBe(503)
    expect(f).not.toHaveBeenCalled()
  })
  it('ventas: abre, responde y guarda con la service key', async () => {
    const { f, calls } = fakeDb()
    const { provider } = scripted(call('estimar_precio', { tipo_proyecto: 'landing' }), text('Desde RD$4,500.'))
    const r = await makeHandler(env, { fetchImpl: f, provider })(post({ agent: 'ventas', message: ' ¿Precio de una landing? ', visitor_id: VISITOR }))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ conversation_id: CONV, reply: 'Desde RD$4,500.', lead_created: false, ticket_created: false })
    const begin = calls.find((c) => c.path.endsWith('ai_begin'))!
    expect(begin.auth).toBe('Bearer svc')
    expect(begin.body).toMatchObject({ p_agent: 'ventas', p_user: null, p_message: '¿Precio de una landing?' })
    expect((begin.body as { p_visitor_hash: string }).p_visitor_hash).toMatch(/^[0-9a-f]{64}$/)
    const finish = calls.find((c) => c.path.endsWith('ai_finish'))!
    expect(finish.body).toMatchObject({ p_tools: ['estimar_precio'], p_tokens_in: 30, p_tokens_out: 8 })
  })
  it('ventas sin identificador de visitante: 400', async () => {
    const { f } = fakeDb()
    expect((await makeHandler(env, { fetchImpl: f, provider: scripted().provider })(post({ agent: 'ventas', message: 'hola' }))).status).toBe(400)
  })
  it('panel exige sesión real (no la clave anónima)', async () => {
    const { f } = fakeDb()
    const h = makeHandler(env, { fetchImpl: f, provider: scripted().provider })
    expect((await h(post({ agent: 'panel', message: 'hola' }))).status).toBe(401)
    expect((await h(post({ agent: 'panel', message: 'hola' }, { authorization: 'Bearer anon' }))).status).toBe(401)
  })
  it('panel sin permiso ia.ver: 403', async () => {
    const { f } = fakeDb({ user: () => new Response(JSON.stringify({ id: 'u1' })), has_permission: () => new Response('false') })
    expect((await makeHandler(env, { fetchImpl: f, provider: scripted().provider })(post({ agent: 'panel', message: 'hola' }, { authorization: 'Bearer jwt' }))).status).toBe(403)
  })
  it('panel: las herramientas usan la sesión de la persona, no la service key', async () => {
    const { f, calls } = fakeDb({ user: () => new Response(JSON.stringify({ id: 'u1' })), has_permission: () => new Response('true') })
    const { provider } = scripted(call('facturas_pendientes'), text('No hay facturas pendientes.'))
    const r = await makeHandler(env, { fetchImpl: f, provider })(post({ agent: 'panel', message: '¿Qué me deben?' }, { authorization: 'Bearer jwt' }))
    expect(r.status).toBe(200)
    expect(calls.find((c) => c.path.includes('invoice_summary'))!.auth).toBe('Bearer jwt')
    expect(calls.find((c) => c.path.endsWith('ai_begin'))!.body).toMatchObject({ p_agent: 'panel', p_user: 'u1', p_client: null })
  })
  it('soporte solo para clientes del portal', async () => {
    const { f } = fakeDb({ user: () => new Response(JSON.stringify({ id: 'u1' })), my_client_id: () => new Response('null') })
    expect((await makeHandler(env, { fetchImpl: f, provider: scripted().provider })(post({ agent: 'soporte', message: 'hola' }, { authorization: 'Bearer jwt' }))).status).toBe(403)
  })
  it('límites de la base → mensaje amable y 429', async () => {
    const { f } = fakeDb({ ai_begin: () => new Response(JSON.stringify({ message: 'AI_DAILY_LIMIT' }), { status: 400 }) })
    const r = await makeHandler(env, { fetchImpl: f, provider: scripted().provider })(post({ agent: 'ventas', message: 'hola', visitor_id: VISITOR }))
    expect(r.status).toBe(429)
    expect((await r.json()).error).toMatch(/WhatsApp/)
  })
  it('asistente apagado → 403', async () => {
    const { f } = fakeDb({ ai_begin: () => new Response(JSON.stringify({ message: 'AI_DISABLED' }), { status: 400 }) })
    expect((await makeHandler(env, { fetchImpl: f, provider: scripted().provider })(post({ agent: 'ventas', message: 'hola', visitor_id: VISITOR }))).status).toBe(403)
  })
  it('si la IA falla: respuesta amable y la conversación queda registrada', async () => {
    const { f, calls } = fakeDb()
    const provider: AIProvider = { generate: async () => { throw new ProviderError('x', 'limit') } }
    const r = await makeHandler(env, { fetchImpl: f, provider })(post({ agent: 'ventas', message: 'hola', visitor_id: VISITOR }))
    expect(r.status).toBe(502)
    expect((await r.json()).error).toMatch(/ocupado/)
    expect(calls.find((c) => c.path.endsWith('ai_finish'))!.body).toMatchObject({ p_reply: '[sin respuesta: limit]' })
  })
  it('fecha de hoy en República Dominicana', () => {
    expect(todayDR(new Date('2026-12-24T02:00:00Z'))).toBe('2026-12-23')
  })
})
