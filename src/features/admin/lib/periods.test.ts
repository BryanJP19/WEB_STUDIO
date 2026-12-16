import { describe, expect, it } from 'vitest'
import { isValidISODate, presetRange, rangeError, readPeriod } from './periods'

const today = new Date(2026, 11, 16) // 16 dic 2026

describe('presetRange', () => {
  it('este mes', () => expect(presetRange('mes', today)).toEqual({ from: '2026-12-01', to: '2026-12-31' }))
  it('mes anterior', () => expect(presetRange('mes_anterior', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' }))
  it('mes anterior en enero cruza de año', () => expect(presetRange('mes_anterior', new Date(2027, 0, 10))).toEqual({ from: '2026-12-01', to: '2026-12-31' }))
  it('últimos 90 días incluye hoy', () => expect(presetRange('90d', today)).toEqual({ from: '2026-09-18', to: '2026-12-16' }))
  it('este año', () => expect(presetRange('anio', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' }))
  it('febrero bisiesto', () => expect(presetRange('mes', new Date(2028, 1, 5))).toEqual({ from: '2028-02-01', to: '2028-02-29' }))
})

describe('readPeriod', () => {
  it('sin parámetros: este mes', () => expect(readPeriod(new URLSearchParams(), today)).toEqual({ preset: 'mes', from: '2026-12-01', to: '2026-12-31' }))
  it('preset conocido', () => expect(readPeriod(new URLSearchParams('periodo=anio'), today).from).toBe('2026-01-01'))
  it('personalizado válido', () => {
    expect(readPeriod(new URLSearchParams('periodo=personalizado&desde=2026-03-01&hasta=2026-03-15'), today))
      .toEqual({ preset: 'personalizado', from: '2026-03-01', to: '2026-03-15' })
  })
  it('valores inválidos vuelven a este mes', () => {
    for (const q of ['periodo=xyz', 'periodo=personalizado&desde=2026-03-15&hasta=2026-03-01', 'periodo=personalizado&desde=2026-02-31&hasta=2026-03-01', 'periodo=personalizado&desde=2020-01-01&hasta=2026-01-01']) {
      expect(readPeriod(new URLSearchParams(q), today).preset).toBe('mes')
    }
  })
})

describe('validación de fechas', () => {
  it('isValidISODate', () => {
    expect(isValidISODate('2026-12-16')).toBe(true)
    expect(isValidISODate('2026-02-30')).toBe(false)
    expect(isValidISODate('16/12/2026')).toBe(false)
  })
  it('rangeError', () => {
    expect(rangeError('2026-01-01', '2026-01-31')).toBeNull()
    expect(rangeError('2026-02-01', '2026-01-31')).toMatch(/anterior/)
    expect(rangeError('', '2026-01-31')).toMatch(/ambas/)
  })
})
