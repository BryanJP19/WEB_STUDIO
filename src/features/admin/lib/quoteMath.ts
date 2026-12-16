/**
 * Totales de una cotización. MISMA fórmula que la vista SQL `quotation_totals`
 * (supabase/migrations/20261219000000_fase3_cotizaciones.sql): el editor muestra
 * lo mismo que guardará la base. Probado en quoteMath.test.ts.
 */
export interface MathItem { quantity: number | string; unit_price: number | string; unit_cost?: number | string; taxable?: boolean }

const n = (v: unknown) => Number(v ?? 0) || 0
/** Redondeo a centavos alejándose de cero, como round(x, 2) de PostgreSQL */
export const round2 = (v: number) => Math.sign(v) * Math.round((Math.abs(v) + Number.EPSILON) * 100) / 100

export interface QuoteMath {
  subtotal: number; discount: number; discountPercent: number | null
  taxableBase: number; tax: number; total: number
  cost: number; margin: number; marginPercent: number | null
  deposit: number; balance: number
}

export function computeQuote(items: MathItem[], discount: number | string, taxRate: number | string, depositPercent: number | string): QuoteMath {
  const sub = items.reduce((s, i) => s + n(i.quantity) * n(i.unit_price), 0)
  const taxableSub = items.filter((i) => i.taxable !== false).reduce((s, i) => s + n(i.quantity) * n(i.unit_price), 0)
  const cost = items.reduce((s, i) => s + n(i.quantity) * n(i.unit_cost), 0)
  const d = Math.max(0, n(discount))
  const eff = Math.min(d, sub)
  const taxableBase = sub > 0 ? round2(taxableSub * (1 - eff / sub)) : 0
  const tax = round2((taxableBase * n(taxRate)) / 100)
  const total = round2(sub - eff + tax)
  const margin = round2(sub - eff - cost)
  const net = sub - eff
  return {
    subtotal: round2(sub),
    discount: round2(d),
    discountPercent: sub > 0 ? Math.round((d / sub) * 1000) / 10 : null,
    taxableBase,
    tax,
    total,
    cost: round2(cost),
    margin,
    marginPercent: net > 0 ? Math.round((margin / net) * 1000) / 10 : null,
    deposit: round2((total * n(depositPercent)) / 100),
    balance: round2(total - round2((total * n(depositPercent)) / 100)),
  }
}

/** ¿El descuento necesita autorización? (misma regla que save_quotation) */
export function discountNeedsApproval(subtotal: number, discount: number, maxPercent: number, approved: boolean): boolean {
  return !approved && subtotal > 0 && discount > round2((subtotal * maxPercent) / 100)
}
