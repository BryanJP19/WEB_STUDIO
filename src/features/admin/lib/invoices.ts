/**
 * Facturas: código, estado de pago y antigüedad de lo pendiente.
 * El estado de pago lo calcula la base (vista invoice_summary); paymentStatus()
 * replica esa regla para mostrar el estado al momento en el editor. Probado en invoices.test.ts.
 */
import { round2 } from './quoteMath'

export const invoiceCode = (n: number) => `FAC-${String(n).padStart(4, '0')}`

export type PaymentStatus = 'borrador' | 'pendiente' | 'parcial' | 'pagada' | 'vencida' | 'anulada'

/** Misma regla que invoice_summary.payment_status */
export function paymentStatus(status: string, total: number, paid: number, dueDate: string, today: string): PaymentStatus {
  if (status === 'borrador') return 'borrador'
  if (status === 'anulada') return 'anulada'
  if (paid >= total) return 'pagada'
  if (dueDate < today) return 'vencida'
  if (paid > 0) return 'parcial'
  return 'pendiente'
}

export const agingBuckets = [
  { id: 'al_dia', label: 'Al día' },
  { id: 'd1_30', label: '1–30 días' },
  { id: 'd31_60', label: '31–60 días' },
  { id: 'd61_90', label: '61–90 días' },
  { id: 'd90', label: 'Más de 90 días' },
] as const
export type AgingBucket = (typeof agingBuckets)[number]['id']

export function agingBucket(daysOverdue: number): AgingBucket {
  if (daysOverdue <= 0) return 'al_dia'
  if (daysOverdue <= 30) return 'd1_30'
  if (daysOverdue <= 60) return 'd31_60'
  if (daysOverdue <= 90) return 'd61_90'
  return 'd90'
}

export interface Receivable { status: string; balance: number | string; days_overdue: number }

/** Saldo pendiente de facturas emitidas, por antigüedad del vencimiento */
export function agingReport(rows: Receivable[]): Record<AgingBucket, { amount: number; count: number }> {
  const out = Object.fromEntries(agingBuckets.map((b) => [b.id, { amount: 0, count: 0 }])) as Record<AgingBucket, { amount: number; count: number }>
  for (const r of rows) {
    const balance = Number(r.balance) || 0
    if (r.status !== 'emitida' || balance <= 0) continue
    const b = out[agingBucket(r.days_overdue)]
    b.amount = round2(b.amount + balance)
    b.count += 1
  }
  return out
}

/** Gastos agrupados por categoría, de mayor a menor */
export function byCategory(rows: { category: string; amount: number | string }[]): { category: string; amount: number; share: number }[] {
  const map = new Map<string, number>()
  for (const r of rows) {
    const key = r.category.trim().toLowerCase() || 'sin categoría'
    map.set(key, (map.get(key) ?? 0) + (Number(r.amount) || 0))
  }
  const total = [...map.values()].reduce((s, v) => s + v, 0)
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount: round2(amount), share: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0 }))
    .sort((a, b) => b.amount - a.amount)
}
