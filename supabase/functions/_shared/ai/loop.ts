import type { AIProvider, Content, ToolDeclaration } from './gemini.ts'

export interface ToolLog { tool: string; args: Record<string, unknown>; ok: boolean; error?: string; ms: number }

export interface AgentRun {
  reply: string
  tools: string[]
  logs: ToolLog[]
  tokensIn: number
  tokensOut: number
}

/** Una herramienta devuelve datos (se pasan a la IA) o lanza un Error con un mensaje legible */
export type Executor = (name: string, args: Record<string, unknown>) => Promise<unknown>

/**
 * Bucle de herramientas: la IA pide datos, el servidor los obtiene con los
 * permisos de quien pregunta y se los devuelve, hasta que la IA responde texto.
 * Máximo `maxSteps` llamadas a la IA por mensaje.
 */
export async function runAgent(opts: {
  provider: AIProvider
  system: string
  history: { role: 'user' | 'assistant'; content: string }[]
  tools: ToolDeclaration[]
  execute: Executor
  maxSteps?: number
}): Promise<AgentRun> {
  const contents: Content[] = opts.history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] }))
  const allowed = new Set(opts.tools.map((t) => t.name))
  const logs: ToolLog[] = []
  let tokensIn = 0, tokensOut = 0
  const maxSteps = opts.maxSteps ?? 5

  for (let step = 0; step < maxSteps; step++) {
    const last = step === maxSteps - 1
    const r = await opts.provider.generate({ system: opts.system, contents, tools: last ? [] : opts.tools })
    tokensIn += r.tokensIn; tokensOut += r.tokensOut
    if (r.calls.length === 0 || last) {
      return { reply: r.text || 'No pude preparar una respuesta. ¿Puedes reformular la pregunta?', tools: [...new Set(logs.map((l) => l.tool))], logs, tokensIn, tokensOut }
    }
    // Las partes del modelo se devuelven tal cual (Gemini exige sus firmas de razonamiento)
    contents.push({ role: 'model', parts: r.parts })
    const responses = []
    for (const call of r.calls.slice(0, 4)) {
      const t0 = Date.now()
      let response: Record<string, unknown>
      if (!allowed.has(call.name)) {
        response = { error: 'Herramienta no disponible' }
        logs.push({ tool: call.name, args: call.args, ok: false, error: 'no permitida', ms: 0 })
      } else {
        try {
          response = { result: await opts.execute(call.name, call.args) }
          logs.push({ tool: call.name, args: call.args, ok: true, ms: Date.now() - t0 })
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Error'
          response = { error: message }
          logs.push({ tool: call.name, args: call.args, ok: false, error: message.slice(0, 500), ms: Date.now() - t0 })
        }
      }
      responses.push({ functionResponse: { name: call.name, response } })
    }
    contents.push({ role: 'user', parts: responses })
  }
  /* c8 ignore next */
  return { reply: '', tools: [], logs, tokensIn, tokensOut }
}
