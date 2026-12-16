import { describe, expect, it } from 'vitest'
import { formatRnc, groupFollowUps, neighbourStage, normalizeRnc, pipelineTotals } from './crm'

describe('embudo', () => {
  it('etapa vecina dentro del embudo abierto', () => {
    expect(neighbourStage('nuevo', 1)).toBe('calificado')
    expect(neighbourStage('nuevo', -1)).toBeNull()
    expect(neighbourStage('negociacion', 1)).toBeNull()
    expect(neighbourStage('ganada', 1)).toBeNull()
  })
  it('totales solo de oportunidades abiertas, ponderados', () => {
    const t = pipelineTotals([
      { stage: 'propuesta', value: 10000, probability: 50 },
      { stage: 'nuevo', value: '4000', probability: 10 },
      { stage: 'ganada', value: 99999, probability: 100 },
      { stage: 'perdida', value: 5000, probability: 0 },
    ])
    expect(t).toEqual({ count: 2, value: 14000, weighted: 5400 })
  })
})

describe('RNC / cédula', () => {
  it('normaliza guiones y espacios', () => {
    expect(normalizeRnc('1-01-23456-7')).toEqual({ value: '101234567' })
    expect(normalizeRnc('001-1234567-8')).toEqual({ value: '00112345678' })
    expect(normalizeRnc('')).toEqual({ value: null })
  })
  it('rechaza largos inválidos', () => expect(normalizeRnc('12345').error).toMatch(/9 dígitos/))
  it('formatea', () => {
    expect(formatRnc('101234567')).toBe('1-01-23456-7')
    expect(formatRnc('00112345678')).toBe('001-1234567-8')
    expect(formatRnc(null)).toBe('—')
  })
})

describe('groupFollowUps', () => {
  const now = new Date(2026, 11, 16, 15, 0) // 16 dic 15:00
  const at = (d: number, h: number) => new Date(2026, 11, d, h, 0).toISOString()
  it('agrupa por vencidos, hoy, semana y después; ignora hechos y sin fecha', () => {
    const g = groupFollowUps([
      { id: 'a', due_at: at(15, 10), done_at: null },
      { id: 'b', due_at: at(16, 9), done_at: null }, // hoy pero ya pasó la hora → vencido
      { id: 'c', due_at: at(16, 18), done_at: null },
      { id: 'd', due_at: at(20, 9), done_at: null },
      { id: 'e', due_at: at(30, 9), done_at: null },
      { id: 'f', due_at: at(14, 9), done_at: at(14, 10) },
      { id: 'g', due_at: null, done_at: null },
    ], now)
    expect(g.vencidos.map((r) => r.id)).toEqual(['a', 'b'])
    expect(g.hoy.map((r) => r.id)).toEqual(['c'])
    expect(g.semana.map((r) => r.id)).toEqual(['d'])
    expect(g.despues.map((r) => r.id)).toEqual(['e'])
  })
})
