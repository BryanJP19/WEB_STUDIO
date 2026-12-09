import { describe, expect, it } from 'vitest'
import { calculateQuote } from './calculator'
import { buildQuoteWhatsApp } from './summary'
import { quoteSchema } from './schema'

const base = { pages: 1, sections: 4, addons: [], hosting: 'have', maintenance: 'none' } as const

describe('calculateQuote', () => {
  it('landing sin extras = precio Starter', () => {
    const r = calculateQuote({ ...base, projectType: 'landing', addons: [] })
    expect(r.subtotal).toBe(4500)
    expect(r.min).toBe(4500)
    expect(r.max).toBeGreaterThan(r.min)
    expect(r.toReview).toEqual([])
  })

  it('suma páginas y secciones adicionales', () => {
    const r = calculateQuote({ ...base, projectType: 'landing', pages: 3, sections: 6, addons: [] })
    // 4500 + 2 páginas × 1200 + 2 secciones × 500
    expect(r.subtotal).toBe(4500 + 2400 + 1000)
  })

  it('no cobra módulos ya incluidos en el tipo de proyecto', () => {
    const r = calculateQuote({ ...base, projectType: 'ecommerce', pages: 6, sections: 10, addons: ['store', 'catalog'] })
    expect(r.subtotal).toBe(15000)
    expect(r.lines.filter((l) => l.amount === 0)).toHaveLength(2)
    expect(r.baseIsMinimum).toBe(true)
  })

  it('marca funciones a medida sin inventar importes', () => {
    const r = calculateQuote({ ...base, projectType: 'corporate', pages: 5, sections: 10, addons: ['payments', 'integrations'], hosting: 'need' })
    expect(r.subtotal).toBe(8500)
    expect(r.toReview).toHaveLength(2)
    expect(r.external.length).toBe(2)
  })

  it('incluye el plan de mantenimiento como cuota mensual aparte', () => {
    const r = calculateQuote({ ...base, projectType: 'landing', addons: [], maintenance: 'business' })
    expect(r.monthly?.price).toBe(1000)
    expect(r.subtotal).toBe(4500)
  })

  it('ignora números negativos o decimales', () => {
    const r = calculateQuote({ ...base, projectType: 'landing', pages: -3, sections: 4.9, addons: [] })
    expect(r.subtotal).toBe(4500)
  })
})

describe('quoteSchema y resumen', () => {
  const valid = {
    projectType: 'corporate', businessType: 'Restaurante o cafetería', pages: '5', sections: '12', addons: ['booking'], hosting: 'need',
    maintenance: 'essential', description: '', name: ' Ana  Pérez ', email: 'ANA@correo.com', phone: '809-555-1234', consent: true, website: '',
  }
  it('valida y normaliza datos', () => {
    const r = quoteSchema.safeParse(valid)
    expect(r.success).toBe(true)
    if (r.success) {
      expect(r.data.name).toBe('Ana Pérez')
      expect(r.data.email).toBe('ana@correo.com')
      expect(r.data.pages).toBe(5)
    }
  })
  it('exige consentimiento y correo válido', () => {
    expect(quoteSchema.safeParse({ ...valid, consent: false }).success).toBe(false)
    expect(quoteSchema.safeParse({ ...valid, email: 'x' }).success).toBe(false)
  })
  it('genera un mensaje de WhatsApp con el estimado', () => {
    const data = quoteSchema.parse(valid)
    const msg = buildQuoteWhatsApp(data, calculateQuote(data))
    expect(msg).toContain('*Nombre:* Ana Pérez')
    expect(msg).toContain('Página corporativa')
    expect(msg).toContain('RD$13,000')
  })
})
