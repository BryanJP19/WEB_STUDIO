import { describe, expect, it } from 'vitest'
import { formatWaPhone, isUnanswered, replyWindow, sortConversations } from './whatsapp'

const now = new Date('2026-12-17T12:00:00Z').getTime()
const ago = (h: number) => new Date(now - h * 3600_000).toISOString()

describe('replyWindow', () => {
  it('abierta dentro de las 24 h, con el tiempo que queda', () => {
    const w = replyWindow(ago(3), now)
    expect(w.open).toBe(true)
    expect(w.label).toBe('Puedes responder durante 21 h')
  })
  it('cerrada después de 24 h', () => {
    expect(replyWindow(ago(30), now)).toMatchObject({ open: false, label: 'Ventana cerrada hace 6 h' })
  })
  it('sin mensajes del cliente', () => {
    expect(replyWindow(null, now)).toEqual({ open: false, closesAt: null, label: 'El cliente no ha escrito' })
  })
})

describe('formatWaPhone', () => {
  it('formatea números de RD y EE. UU.', () => expect(formatWaPhone('18095551234')).toBe('+1 (809) 555-1234'))
  it('otros países con +', () => expect(formatWaPhone('34600111222')).toBe('+34600111222'))
  it('vacío', () => expect(formatWaPhone('')).toBe(''))
})

describe('sortConversations / isUnanswered', () => {
  it('sin leer primero y luego por fecha', () => {
    const rows = [
      { id: 'a', status: 'abierta', unread: 0, last_message_at: ago(1) },
      { id: 'b', status: 'abierta', unread: 2, last_message_at: ago(5) },
      { id: 'c', status: 'abierta', unread: 0, last_message_at: ago(0.5) },
    ]
    expect(sortConversations(rows).map((r) => r.id)).toEqual(['b', 'c', 'a'])
  })
  it('sin responder', () => {
    expect(isUnanswered({ last_inbound_at: ago(1), last_outbound_at: null })).toBe(true)
    expect(isUnanswered({ last_inbound_at: ago(2), last_outbound_at: ago(1) })).toBe(false)
    expect(isUnanswered({ last_inbound_at: null, last_outbound_at: ago(1) })).toBe(false)
  })
})
