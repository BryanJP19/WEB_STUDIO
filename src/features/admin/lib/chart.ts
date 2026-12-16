/** Utilidades puras para los gráficos del panel (probadas en chart.test.ts) */

/** Escala «redonda» para el eje Y: máximo y marcas en pasos de 1, 2, 2.5 o 5 × 10^n */
export function niceScale(maxValue: number, tickCount = 4): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return { max: 1, ticks: [0] }
  const rough = maxValue / tickCount
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= rough) ?? 10 * mag
  const max = step * Math.ceil(maxValue / step)
  const ticks: number[] = []
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return { max, ticks }
}

/** RD$ compacto para ejes: RD$0, RD$500, RD$12.5 k, RD$1.2 M */
export function compactDOP(n: number): string {
  const abs = Math.abs(n)
  const fmt = (v: number, unit: string) => `RD$${Number(v.toFixed(1)).toLocaleString('es-DO')}${unit}`
  if (abs >= 1_000_000) return fmt(n / 1_000_000, ' M')
  if (abs >= 1_000) return fmt(n / 1_000, ' k')
  return `RD$${Math.round(n).toLocaleString('es-DO')}`
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** '2026-12' → 'dic' (o 'dic 26' si se pide el año) */
export function monthLabel(ym: string, withYear = false): string {
  const [y = 0, m = 1] = ym.split('-').map(Number)
  const name = MONTHS[(m - 1) % 12] ?? ym
  return withYear ? `${name} ${String(y).slice(2)}` : name
}

/** Porcentaje entero, o null si no hay base (evita «0 %» engañoso cuando no se envió nada) */
export const ratio = (part: number, total: number): number | null => (total > 0 ? Math.round((part / total) * 100) : null)
