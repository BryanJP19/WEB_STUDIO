/** Cálculos financieros puros (probados en finance.test.ts) */

export interface Tx { type: 'ingreso' | 'gasto'; amount: number | string; date: string; project_id?: string | null }
export interface Totals { income: number; expenses: number; net: number }

const n = (v: number | string | null | undefined) => Number(v ?? 0) || 0

export function totals(txs: Tx[]): Totals {
  let income = 0, expenses = 0
  for (const t of txs) {
    if (t.type === 'ingreso') income += n(t.amount)
    else expenses += n(t.amount)
  }
  return { income: round(income), expenses: round(expenses), net: round(income - expenses) }
}

/** Filtra por rango de fechas inclusivo (YYYY-MM-DD; vacío = sin límite) */
export function inRange<T extends { date: string }>(rows: T[], from?: string, to?: string): T[] {
  return rows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to))
}

/** Resumen por mes (YYYY-MM), del más reciente al más antiguo */
export function monthlyReport(txs: Tx[]): ({ month: string } & Totals)[] {
  const groups = new Map<string, Tx[]>()
  for (const t of txs) {
    const m = t.date.slice(0, 7)
    groups.set(m, [...(groups.get(m) ?? []), t])
  }
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, list]) => ({ month, ...totals(list) }))
}

export interface Balance { agreed_amount: number | string; paid: number | string; expenses: number | string }

/** Pendiente por cobrar = acordado − cobrado (nunca negativo). NO es un ingreso. */
export function pendingOf(b: Balance) {
  return round(Math.max(n(b.agreed_amount) - n(b.paid), 0))
}

/** Margen sobre lo cobrado (null si no se ha cobrado nada) */
export function marginOf(b: Balance): number | null {
  const paid = n(b.paid)
  return paid > 0 ? Math.round(((paid - n(b.expenses)) / paid) * 100) : null
}

export interface QuoteItem { quantity: number | string; unit_price: number | string }
export function quoteTotals(items: QuoteItem[], discount: number | string = 0) {
  const subtotal = round(items.reduce((s, i) => s + n(i.quantity) * n(i.unit_price), 0))
  return { subtotal, discount: round(n(discount)), total: round(Math.max(subtotal - n(discount), 0)) }
}

export const round = (v: number) => Math.round(v * 100) / 100

/** Primer y último día del mes de una fecha (YYYY-MM-DD) */
export function monthBounds(d = new Date()) {
  const pad = (x: number) => String(x).padStart(2, '0')
  const y = d.getFullYear(), m = d.getMonth() + 1
  const last = new Date(y, m, 0).getDate()
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` }
}

export function monthLabel(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' })
}
