import { describe, expect, it } from 'vitest'
import { compactDOP, monthLabel, niceScale, ratio } from './chart'

describe('niceScale', () => {
  it('redondea hacia arriba con pasos legibles', () => {
    const s = niceScale(23_400)
    expect(s.max).toBeGreaterThanOrEqual(23_400)
    expect(s.ticks[0]).toBe(0)
    expect(s.ticks.at(-1)).toBe(s.max)
    expect(s.ticks.length).toBeLessThanOrEqual(6)
  })
  it('valores concretos', () => {
    expect(niceScale(8_500).ticks).toEqual([0, 2_500, 5_000, 7_500, 10_000])
    expect(niceScale(100).ticks).toEqual([0, 25, 50, 75, 100])
  })
  it('sin datos: escala mínima', () => expect(niceScale(0)).toEqual({ max: 1, ticks: [0] }))
})

describe('formato', () => {
  it('compactDOP', () => {
    expect(compactDOP(500)).toBe('RD$500')
    expect(compactDOP(12_500)).toMatch(/^RD\$12[.,]5 k$/)
    expect(compactDOP(1_200_000)).toMatch(/^RD\$1[.,]2 M$/)
  })
  it('monthLabel', () => {
    expect(monthLabel('2026-12')).toBe('dic')
    expect(monthLabel('2027-01', true)).toBe('ene 27')
  })
  it('ratio', () => {
    expect(ratio(1, 4)).toBe(25)
    expect(ratio(0, 0)).toBeNull()
  })
})
