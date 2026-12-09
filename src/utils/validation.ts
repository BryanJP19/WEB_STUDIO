import { z } from 'zod'

/** Quita caracteres de control y espacios sobrantes (no altera tildes ni ñ) */
// eslint-disable-next-line no-control-regex -- se eliminan precisamente los caracteres de control
export const sanitizeText = (v: string) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/[ \t]+/g, ' ').trim()

export const textField = (label: string, { min = 1, max = 120 } = {}) =>
  z.string().transform(sanitizeText).pipe(
    z.string().min(min, min === 1 ? `Escribe ${label}` : `${label[0]!.toUpperCase()}${label.slice(1)}: mínimo ${min} caracteres`).max(max, `Máximo ${max} caracteres`),
  )

export const optionalText = (max = 2000) => z.string().transform(sanitizeText).pipe(z.string().max(max, `Máximo ${max} caracteres`))

/** Teléfono: 10 a 15 dígitos (República Dominicana o internacional) */
export const phoneField = z
  .string()
  .transform((v) => v.trim())
  .refine((v) => /^[+\d\s().-]+$/.test(v) && v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15, 'Escribe un teléfono válido, p. ej. 809 555 1234')

export const emailField = z.string().trim().toLowerCase().email('Escribe un correo válido').max(160)
export const optionalEmail = z.union([z.literal(''), emailField])
