/** Períodos del dashboard. Fechas locales en formato YYYY-MM-DD (inclusivas). */

export type PeriodPreset = 'mes' | 'mes_anterior' | '90d' | 'anio' | 'personalizado'

export const periodPresets: { value: PeriodPreset; label: string }[] = [
  { value: 'mes', label: 'Este mes' },
  { value: 'mes_anterior', label: 'Mes anterior' },
  { value: '90d', label: 'Últimos 90 días' },
  { value: 'anio', label: 'Este año' },
  { value: 'personalizado', label: 'Personalizado' },
]

export interface Period { preset: PeriodPreset; from: string; to: string }

/** Rango máximo aceptado (igual que dashboard_summary en la base) */
export const MAX_RANGE_DAYS = 1100

const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

/** 'YYYY-MM-DD' → [año, mes (1-12), día]; asume formato ya validado con ISO_RE */
const parts = (s: string): [number, number, number] => {
  const [y = 0, m = 1, d = 1] = s.split('-').map(Number)
  return [y, m, d]
}

/** ¿Es una fecha real (no 2026-02-31)? */
export function isValidISODate(s: string | null | undefined): s is string {
  if (!s || !ISO_RE.test(s)) return false
  const [y, m, d] = parts(s)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

const daysBetween = (from: string, to: string) => {
  const utc = (s: string) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) }
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

export function presetRange(preset: Exclude<PeriodPreset, 'personalizado'>, today: Date): { from: string; to: string } {
  const y = today.getFullYear(), m = today.getMonth()
  switch (preset) {
    case 'mes': return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) }
    case 'mes_anterior': return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) }
    case '90d': return { from: iso(new Date(y, m, today.getDate() - 89)), to: iso(today) }
    case 'anio': return { from: iso(new Date(y, 0, 1)), to: iso(new Date(y, 11, 31)) }
  }
}

/**
 * Lee el período de la URL (?periodo=&desde=&hasta=). Cualquier valor inválido
 * vuelve a «Este mes» en lugar de romper la pantalla.
 */
export function readPeriod(params: URLSearchParams, today = new Date()): Period {
  const preset = params.get('periodo') as PeriodPreset | null
  if (preset === 'personalizado') {
    const from = params.get('desde'), to = params.get('hasta')
    if (isValidISODate(from) && isValidISODate(to) && from <= to && daysBetween(from, to) <= MAX_RANGE_DAYS) {
      return { preset, from, to }
    }
  } else if (preset && periodPresets.some((p) => p.value === preset)) {
    return { preset, ...presetRange(preset as Exclude<PeriodPreset, 'personalizado'>, today) }
  }
  return { preset: 'mes', ...presetRange('mes', today) }
}

/** Error legible para un rango personalizado, o null si es válido */
export function rangeError(from: string, to: string): string | null {
  if (!isValidISODate(from) || !isValidISODate(to)) return 'Elige ambas fechas.'
  if (from > to) return 'La fecha inicial debe ser anterior a la final.'
  if (daysBetween(from, to) > MAX_RANGE_DAYS) return 'El rango máximo es de 3 años.'
  return null
}
