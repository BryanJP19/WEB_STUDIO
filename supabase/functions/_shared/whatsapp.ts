/**
 * Lógica de WhatsApp Cloud API sin dependencias de Deno, para poder probarla con
 * Vitest y usarla desde las Edge Functions whatsapp-webhook y whatsapp-send.
 */

const encoder = new TextEncoder()

const toHex = (buf: ArrayBuffer): string =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')

/** Comparación en tiempo constante (no revela cuántos caracteres coinciden) */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/**
 * Meta firma cada POST del webhook con HMAC-SHA256 del cuerpo crudo y el
 * «App Secret» de la app: cabecera `X-Hub-Signature-256: sha256=<hex>`.
 */
export async function verifySignature(appSecret: string, rawBody: string, header: string | null): Promise<boolean> {
  if (!appSecret || !header?.startsWith('sha256=')) return false
  const key = await crypto.subtle.importKey('raw', encoder.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody)))
  return safeEqual(expected, header.slice('sha256='.length).toLowerCase())
}

/** Verificación del webhook (GET): devuelve el challenge si el token coincide */
export function verifyChallenge(params: URLSearchParams, verifyToken: string): string | null {
  if (!verifyToken) return null
  const token = params.get('hub.verify_token') ?? ''
  if (params.get('hub.mode') !== 'subscribe' || !safeEqual(token, verifyToken)) return null
  return params.get('hub.challenge')
}

/** Cuerpo de un mensaje de texto para POST /{phone-number-id}/messages */
export function textMessage(to: string, body: string) {
  return { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: true, body } }
}

/** Motivo legible de un error de la Graph API (sin exponer el token ni detalles internos) */
export function graphError(status: number, json: unknown): string {
  const err = (json as { error?: { message?: string; code?: number; error_data?: { details?: string } } } | null)?.error
  if (err?.code === 131047 || err?.code === 131026) return 'WhatsApp no permite este mensaje: el cliente no escribió en las últimas 24 horas o no puede recibirlo.'
  if (err?.code === 190 || status === 401) return 'El token de WhatsApp venció o no es válido. Hay que renovarlo en Meta.'
  const detail = err?.error_data?.details ?? err?.message
  return (detail ? `WhatsApp rechazó el mensaje: ${detail}` : `WhatsApp respondió con error ${status}`).slice(0, 500)
}

export interface WhatsAppConfig {
  token: string
  phoneNumberId: string
  graphVersion: string
}

/** Configuración de envío a partir de las variables de entorno; null si falta algo */
export function sendConfig(env: (name: string) => string | undefined): WhatsAppConfig | null {
  const token = env('WA_ACCESS_TOKEN')?.trim()
  const phoneNumberId = env('WA_PHONE_NUMBER_ID')?.trim()
  if (!token || !phoneNumberId || !/^\d{5,30}$/.test(phoneNumberId)) return null
  const graphVersion = env('WA_GRAPH_VERSION')?.trim() || 'v26.0'
  return { token, phoneNumberId, graphVersion: /^v\d+\.\d+$/.test(graphVersion) ? graphVersion : 'v26.0' }
}
