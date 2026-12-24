/**
 * Proveedor Gemini (Google AI Studio) por REST, sin SDK.
 * La interfaz AIProvider permite cambiar a otro proveedor sin tocar los asistentes.
 */

export interface ToolDeclaration {
  name: string
  description: string
  parameters?: { type: 'object'; properties: Record<string, unknown>; required?: string[] }
}

/** Parte de un mensaje en formato Gemini. Se guardan tal cual (incluye thoughtSignature). */
export type Part = Record<string, unknown> & {
  text?: string
  functionCall?: { name: string; args?: Record<string, unknown> }
  functionResponse?: { name: string; response: Record<string, unknown> }
}
export interface Content { role: 'user' | 'model'; parts: Part[] }

export interface GenerateResult {
  parts: Part[]
  text: string
  calls: { name: string; args: Record<string, unknown> }[]
  tokensIn: number
  tokensOut: number
}

export interface AIProvider {
  generate(req: { system: string; contents: Content[]; tools: ToolDeclaration[] }): Promise<GenerateResult>
}

export class ProviderError extends Error {
  constructor(message: string, readonly kind: 'limit' | 'auth' | 'model' | 'unavailable' | 'blocked') { super(message) }
}

export function geminiProvider(opts: { apiKey: string; model: string; fetchImpl?: typeof fetch; timeoutMs?: number }): AIProvider {
  const f = opts.fetchImpl ?? fetch
  return {
    async generate({ system, contents, tools }) {
      const body = {
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(tools.length ? { tools: [{ functionDeclarations: tools }] } : {}),
        generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
      }
      let res: Response
      try {
        res = await f(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': opts.apiKey },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
        })
      } catch {
        throw new ProviderError('El servicio de IA no respondió a tiempo.', 'unavailable')
      }
      const json = await res.json().catch(() => null) as {
        candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number }
        promptFeedback?: { blockReason?: string }
        error?: { message?: string; status?: string }
      } | null
      if (!res.ok) {
        if (res.status === 429) throw new ProviderError('Se alcanzó el límite de uso de la IA. Inténtalo más tarde.', 'limit')
        if (res.status === 401 || res.status === 403) throw new ProviderError('La clave de la IA no es válida.', 'auth')
        if (res.status === 404) throw new ProviderError('El modelo de IA configurado no existe.', 'model')
        throw new ProviderError(`El servicio de IA respondió con error ${res.status}.`, 'unavailable')
      }
      if (json?.promptFeedback?.blockReason) throw new ProviderError('La IA no pudo responder a ese mensaje.', 'blocked')
      const parts = json?.candidates?.[0]?.content?.parts ?? []
      return {
        parts,
        text: parts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('').trim(),
        calls: parts.filter((p) => p.functionCall?.name).map((p) => ({ name: p.functionCall!.name, args: p.functionCall!.args ?? {} })),
        tokensIn: json?.usageMetadata?.promptTokenCount ?? 0,
        tokensOut: json?.usageMetadata?.candidatesTokenCount ?? 0,
      }
    },
  }
}
