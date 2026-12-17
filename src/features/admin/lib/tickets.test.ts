import { describe, expect, it } from 'vitest'
import { shortDuration, slaLabel, slaState, sortTickets } from './tickets'

const now = new Date('2026-12-16T12:00:00Z').getTime()
const t = (status: string, created: string, due: string | null) => ({ status, created_at: created, sla_due_at: due })

describe('slaState', () => {
  it('cerrado y en pausa no corren', () => {
    expect(slaState(t('resuelto', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z'), now)).toBe('cerrado')
    expect(slaState(t('esperando_cliente', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z'), now)).toBe('pausado')
  })
  it('vencido, último cuarto y a tiempo', () => {
    expect(slaState(t('abierto', '2026-12-16T00:00:00Z', '2026-12-16T04:00:00Z'), now)).toBe('vencido')
    // plazo de 4 días, quedan 12 h (< 1 día) → por vencer
    expect(slaState(t('en_progreso', '2026-12-13T00:00:00Z', '2026-12-17T00:00:00Z'), now)).toBe('por_vencer')
    expect(slaState(t('abierto', '2026-12-16T11:00:00Z', '2026-12-19T11:00:00Z'), now)).toBe('a_tiempo')
  })
})

describe('slaLabel y shortDuration', () => {
  it('textos cortos', () => {
    expect(shortDuration(45 * 60000)).toBe('45 min')
    expect(shortDuration(5 * 3600000)).toBe('5 h')
    expect(shortDuration(-3 * 86400000)).toBe('3 d')
    expect(slaLabel(t('abierto', '2026-12-16T00:00:00Z', '2026-12-16T04:00:00Z'), now)).toBe('Vencido hace 8 h')
    expect(slaLabel(t('abierto', '2026-12-16T11:00:00Z', '2026-12-16T16:00:00Z'), now)).toBe('Vence en 4 h')
    expect(slaLabel(t('esperando_cliente', '2026-12-16T11:00:00Z', null), now)).toBe('En pausa')
  })
})

describe('sortTickets', () => {
  it('vencidos primero, cerrados al final', () => {
    const rows = [
      { id: 'cerrado', ...t('cerrado', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z') },
      { id: 'tiempo', ...t('abierto', '2026-12-16T11:00:00Z', '2026-12-19T11:00:00Z') },
      { id: 'vencido', ...t('abierto', '2026-12-16T00:00:00Z', '2026-12-16T04:00:00Z') },
      { id: 'pausa', ...t('esperando_cliente', '2026-12-16T00:00:00Z', '2026-12-16T04:00:00Z') },
    ]
    expect(sortTickets(rows, now).map((r) => r.id)).toEqual(['vencido', 'tiempo', 'pausa', 'cerrado'])
  })
})
