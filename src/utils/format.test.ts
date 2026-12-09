import { describe, expect, it } from 'vitest'
import { formatDOP } from './format'

describe('formatDOP', () => {
  it('formatea pesos dominicanos sin decimales', () => {
    expect(formatDOP(4500)).toBe('RD$4,500')
    expect(formatDOP(25000.4)).toBe('RD$25,000')
  })
})
