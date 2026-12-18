import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { graphError, safeEqual, sendConfig, textMessage, verifyChallenge, verifySignature } from './whatsapp.ts'

const sign = (secret: string, body: string) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')

describe('verifySignature', () => {
  const body = '{"object":"whatsapp_business_account","entry":[]}'
  it('acepta la firma correcta de Meta', async () => {
    expect(await verifySignature('s3cret', body, sign('s3cret', body))).toBe(true)
  })
  it('rechaza otro secreto, cuerpo alterado, sin cabecera o formato distinto', async () => {
    expect(await verifySignature('s3cret', body, sign('otro', body))).toBe(false)
    expect(await verifySignature('s3cret', body + ' ', sign('s3cret', body))).toBe(false)
    expect(await verifySignature('s3cret', body, null)).toBe(false)
    expect(await verifySignature('s3cret', body, sign('s3cret', body).replace('sha256=', 'sha1='))).toBe(false)
  })
  it('sin secreto configurado nunca acepta', async () => {
    expect(await verifySignature('', body, sign('', body))).toBe(false)
  })
  it('acepta la firma en mayúsculas', async () => {
    expect(await verifySignature('k', body, sign('k', body).toUpperCase().replace('SHA256=', 'sha256='))).toBe(true)
  })
})

describe('verifyChallenge', () => {
  const q = (s: string) => new URLSearchParams(s)
  it('devuelve el challenge con el token correcto', () => {
    expect(verifyChallenge(q('hub.mode=subscribe&hub.verify_token=abc&hub.challenge=123'), 'abc')).toBe('123')
  })
  it('null con token incorrecto, otro modo o sin token configurado', () => {
    expect(verifyChallenge(q('hub.mode=subscribe&hub.verify_token=x&hub.challenge=1'), 'abc')).toBeNull()
    expect(verifyChallenge(q('hub.mode=unsubscribe&hub.verify_token=abc&hub.challenge=1'), 'abc')).toBeNull()
    expect(verifyChallenge(q('hub.mode=subscribe&hub.verify_token=&hub.challenge=1'), '')).toBeNull()
  })
})

describe('utilidades', () => {
  it('safeEqual', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'ab')).toBe(false)
  })
  it('textMessage arma el cuerpo de la Cloud API', () => {
    expect(textMessage('18095551234', 'Hola')).toEqual({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '18095551234', type: 'text', text: { preview_url: true, body: 'Hola' } })
  })
  it('graphError traduce los errores frecuentes', () => {
    expect(graphError(400, { error: { code: 131047 } })).toMatch(/24 horas/)
    expect(graphError(401, { error: { code: 190, message: 'token' } })).toMatch(/token/)
    expect(graphError(400, { error: { message: 'Invalid parameter', error_data: { details: 'to inválido' } } })).toBe('WhatsApp rechazó el mensaje: to inválido')
    expect(graphError(500, null)).toBe('WhatsApp respondió con error 500')
  })
  it('sendConfig exige token y número; versión por defecto', () => {
    const env = (vars: Record<string, string>) => (k: string) => vars[k]
    expect(sendConfig(env({}))).toBeNull()
    expect(sendConfig(env({ WA_ACCESS_TOKEN: 't' }))).toBeNull()
    expect(sendConfig(env({ WA_ACCESS_TOKEN: 't', WA_PHONE_NUMBER_ID: 'abc' }))).toBeNull()
    expect(sendConfig(env({ WA_ACCESS_TOKEN: 't', WA_PHONE_NUMBER_ID: '1234567890' }))).toEqual({ token: 't', phoneNumberId: '1234567890', graphVersion: 'v26.0' })
    expect(sendConfig(env({ WA_ACCESS_TOKEN: 't', WA_PHONE_NUMBER_ID: '1234567890', WA_GRAPH_VERSION: 'v27.0' }))?.graphVersion).toBe('v27.0')
  })
})
