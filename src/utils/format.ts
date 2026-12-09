const dop = new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP', maximumFractionDigits: 0 })

/** 4500 → "RD$4,500" (formato consistente en servidor y navegador) */
export const formatDOP = (value: number) => dop.format(Math.round(value)).replace(/^DOP\s?/, 'RD$').replace(/\u00a0/g, '')

export const formatDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Fecha local en formato YYYY-MM-DD (para inputs type=date) */
export const toISODate = (d: Date) => {
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 10)
}
