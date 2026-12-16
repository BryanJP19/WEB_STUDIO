import { describe, expect, it } from 'vitest'
import { computeQuote, discountNeedsApproval } from './quoteMath'

// Los mismos casos se comprueban contra la vista SQL en supabase/tests/rls.test.mjs
describe('computeQuote', () => {
  it('ITBIS 18 % sobre todo, sin descuento, anticipo 50 %', () => {
    const r = computeQuote([{ quantity: 1, unit_price: 8500, unit_cost: 3000 }, { quantity: 2, unit_price: 1500, unit_cost: 0 }], 0, 18, 50)
    expect(r).toMatchObject({ subtotal: 11500, taxableBase: 11500, tax: 2070, total: 13570, cost: 3000, margin: 8500, deposit: 6785, balance: 6785 })
  })
  it('el descuento se reparte entre partidas gravadas y exentas', () => {
    // 10 000 gravado + 5 000 exento, descuento 1 500 (10 %): base gravada 9 000, ITBIS 1 620
    const r = computeQuote([{ quantity: 1, unit_price: 10000 }, { quantity: 1, unit_price: 5000, taxable: false }], 1500, 18, 50)
    expect(r).toMatchObject({ subtotal: 15000, discount: 1500, discountPercent: 10, taxableBase: 9000, tax: 1620, total: 15120, deposit: 7560 })
  })
  it('redondeo a centavos', () => {
    const r = computeQuote([{ quantity: 3, unit_price: 333.33 }], 0, 18, 30)
    expect(r.subtotal).toBe(999.99)
    expect(r.tax).toBe(180)
    expect(r.total).toBe(1179.99)
    expect(r.deposit).toBe(354)
  })
  it('descuento mayor que el subtotal no da total negativo', () => {
    const r = computeQuote([{ quantity: 1, unit_price: 1000 }], 5000, 18, 50)
    expect(r.total).toBe(0)
    expect(r.tax).toBe(0)
  })
  it('sin partidas', () => {
    expect(computeQuote([], 0, 18, 50)).toMatchObject({ subtotal: 0, total: 0, discountPercent: null, marginPercent: null })
  })
  it('margen en porcentaje sobre la venta neta', () => {
    expect(computeQuote([{ quantity: 1, unit_price: 10000, unit_cost: 4000 }], 0, 0, 0).marginPercent).toBe(60)
  })
})

describe('discountNeedsApproval', () => {
  it('por encima del máximo y sin autorizar', () => {
    expect(discountNeedsApproval(10000, 1500, 10, false)).toBe(true)
    expect(discountNeedsApproval(10000, 1000, 10, false)).toBe(false)
    expect(discountNeedsApproval(10000, 1500, 10, true)).toBe(false)
  })
})
