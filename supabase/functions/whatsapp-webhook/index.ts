// Webhook de WhatsApp Cloud API (Meta).
//
//   GET  → verificación de la suscripción (hub.verify_token = WA_VERIFY_TOKEN)
//   POST → mensajes, estados de entrega y ecos de la app del teléfono.
//          Se verifica la firma X-Hub-Signature-256 con WA_APP_SECRET antes de
//          tocar la base; luego public.wa_ingest() lo guarda (idempotente: si Meta
//          reintenta, no se duplica nada).
//
// Secretos (supabase secrets set …): WA_VERIFY_TOKEN, WA_APP_SECRET.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
// Se despliega SIN verificación de JWT (Meta no envía uno): --no-verify-jwt.
import { verifyChallenge, verifySignature } from '../_shared/whatsapp.ts'

const MAX_BODY = 1_000_000

Deno.serve(async (req) => {
  const url = new URL(req.url)

  if (req.method === 'GET') {
    const challenge = verifyChallenge(url.searchParams, Deno.env.get('WA_VERIFY_TOKEN') ?? '')
    return challenge != null
      ? new Response(challenge, { status: 200, headers: { 'content-type': 'text/plain' } })
      : new Response('Forbidden', { status: 403 })
  }
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 })

  const appSecret = Deno.env.get('WA_APP_SECRET') ?? ''
  if (!appSecret) {
    console.error('whatsapp-webhook: falta WA_APP_SECRET')
    return new Response('Not configured', { status: 503 })
  }
  const raw = await req.text()
  if (raw.length > MAX_BODY) return new Response('Payload Too Large', { status: 413 })
  if (!(await verifySignature(appSecret, raw, req.headers.get('x-hub-signature-256')))) {
    return new Response('Invalid signature', { status: 401 })
  }

  let payload: unknown
  try { payload = JSON.parse(raw) } catch { return new Response('Bad Request', { status: 400 }) }
  if ((payload as { object?: string })?.object !== 'whatsapp_business_account') {
    return new Response('Ignored', { status: 200 })
  }

  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/wa_ingest`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''}`,
    },
    body: JSON.stringify({ p_payload: payload }),
  })
  if (!res.ok) {
    // 500 para que Meta reintente; wa_ingest no duplica
    console.error('whatsapp-webhook: wa_ingest falló', res.status, await res.text())
    return new Response('Error', { status: 500 })
  }
  console.log('whatsapp-webhook', await res.text())
  return new Response('OK', { status: 200 })
})
