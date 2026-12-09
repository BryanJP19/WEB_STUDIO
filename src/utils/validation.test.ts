import { describe, expect, it } from 'vitest'
import { phoneField, sanitizeText, optionalEmail } from './validation'

describe('validación', () => {
  it('acepta teléfonos dominicanos y rechaza cortos', () => {
    expect(phoneField.safeParse('809-555-1234').success).toBe(true)
    expect(phoneField.safeParse('+1 (829) 555 1234').success).toBe(true)
    expect(phoneField.safeParse('5551234').success).toBe(false)
    expect(phoneField.safeParse('abc8095551234').success).toBe(false)
  })
  it('limpia caracteres de control sin tocar tildes', () => {
    expect(sanitizeText('  Peña\u0000   Gómez ')).toBe('Peña Gómez')
  })
  it('correo opcional', () => {
    expect(optionalEmail.safeParse('').success).toBe(true)
    expect(optionalEmail.safeParse('no-es-correo').success).toBe(false)
  })
})
