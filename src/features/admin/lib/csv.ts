/** Exportación CSV sin dependencias. Separador «;» y BOM para que Excel en español lo abra bien. */

export interface CsvColumn<T> { header: string; value: (row: T) => string | number | null | undefined }

const escape = (v: string | number | null | undefined) => {
  if (v == null) return ''
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v
  // Evita que Excel ejecute fórmulas escritas en un campo (=, +, -, @)
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v !== 'number' ? `'${s}` : s
  return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function toCSV<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [columns.map((c) => escape(c.header)).join(';')]
  for (const r of rows) lines.push(columns.map((c) => escape(c.value(r))).join(';'))
  return '\uFEFF' + lines.join('\r\n')
}

export function downloadCSV(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
