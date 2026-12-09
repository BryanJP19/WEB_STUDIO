import { describe, expect, it } from 'vitest'
import { inRange, marginOf, monthBounds, monthlyReport, pendingOf, quoteTotals, totals, type Tx } from './finance'

const txs: Tx[] = [
  { type: 'ingreso', amount: '5000.00', date: '2026-11-03' },
  { type: 'gasto', amount: 800, date: '2026-11-10' },
  { type: 'ingreso', amount: 2500, date: '2026-12-01' },
  { type: 'gasto', amount: '120.50', date: '2026-12-05' },
]

describe('finanzas', () => {
  it('suma ingresos, gastos y neto (acepta numéricos como texto)', () => {
    expect(totals(txs)).toEqual({ income: 7500, expenses: 920.5, net: 6579.5 })
  })
  it('filtra por rango inclusivo', () => {
    expect(inRange(txs, '2026-11-10', '2026-12-01')).toHaveLength(2)
    expect(inRange(txs, '', '')).toHaveLength(4)
  })
  it('agrupa por mes, más reciente primero', () => {
    const r = monthlyReport(txs)
    expect(r.map((x) => x.month)).toEqual(['2026-12', '2026-11'])
    expect(r[1]).toMatchObject({ income: 5000, expenses: 800, net: 4200 })
  })
  it('el pendiente no es ingreso y nunca es negativo', () => {
    expect(pendingOf({ agreed_amount: 10000, paid: 5000, expenses: 0 })).toBe(5000)
    expect(pendingOf({ agreed_amount: 1000, paid: 1500, expenses: 0 })).toBe(0)
  })
  it('margen sobre lo cobrado', () => {
    expect(marginOf({ agreed_amount: 10000, paid: 5000, expenses: 800 })).toBe(84)
    expect(marginOf({ agreed_amount: 10000, paid: 0, expenses: 800 })).toBeNull()
  })
  it('totales de cotización con descuento', () => {
    expect(quoteTotals([{ quantity: 1, unit_price: 4500 }, { quantity: '2', unit_price: '500' }], 500)).toEqual({ subtotal: 5500, discount: 500, total: 5000 })
    expect(quoteTotals([], 300).total).toBe(0)
  })
  it('límites del mes', () => {
    expect(monthBounds(new Date(2026, 1, 10))).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  })
})
