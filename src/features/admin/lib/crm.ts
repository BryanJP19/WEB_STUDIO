/** Reglas y etiquetas del CRM (probadas en crm.test.ts) */
import type { BadgeTone } from '@/components/ui'

export type Stage = 'nuevo' | 'calificado' | 'propuesta' | 'negociacion' | 'ganada' | 'perdida'

export const stages: { id: Stage; label: string; tone: BadgeTone; probability: number; open: boolean }[] = [
  { id: 'nuevo', label: 'Nuevo', tone: 'neutral', probability: 10, open: true },
  { id: 'calificado', label: 'Calificado', tone: 'info', probability: 25, open: true },
  { id: 'propuesta', label: 'Propuesta enviada', tone: 'accent', probability: 50, open: true },
  { id: 'negociacion', label: 'Negociación', tone: 'warning', probability: 75, open: true },
  { id: 'ganada', label: 'Ganada', tone: 'success', probability: 100, open: false },
  { id: 'perdida', label: 'Perdida', tone: 'danger', probability: 0, open: false },
]
export const stageMap = Object.fromEntries(stages.map((s) => [s.id, { label: s.label, tone: s.tone }])) as Record<string, { label: string; tone: BadgeTone }>
export const openStages = stages.filter((s) => s.open).map((s) => s.id)

/** Etapa siguiente / anterior dentro del embudo abierto (null en los extremos) */
export function neighbourStage(stage: Stage, dir: -1 | 1): Stage | null {
  const i = openStages.indexOf(stage)
  if (i < 0) return null
  return openStages[i + dir] ?? null
}

export const lostReasons = ['Precio', 'Eligió a otro proveedor', 'No respondió', 'Pospuesto', 'No tenía presupuesto', 'No era lo que buscaba', 'Otro']

export const activityKinds: Record<string, string> = {
  llamada: 'Llamada', whatsapp: 'WhatsApp', correo: 'Correo', reunion: 'Reunión', nota: 'Nota', tarea: 'Tarea',
}

export const tagColors: Record<string, string> = {
  gris: 'Gris', azul: 'Azul', verde: 'Verde', ambar: 'Ámbar', rojo: 'Rojo', violeta: 'Violeta',
}

export const clientKinds: Record<string, string> = { persona: 'Persona', empresa: 'Empresa' }

/** RNC (9 dígitos) o cédula (11): deja solo números; vacío → null; otro largo → error */
export function normalizeRnc(v: unknown): { value: string | null; error?: string } {
  const digits = String(v ?? '').replace(/\D/g, '')
  if (!digits) return { value: null }
  if (digits.length === 9 || digits.length === 11) return { value: digits }
  return { value: null, error: 'El RNC tiene 9 dígitos y la cédula 11.' }
}

/** 101234567 → 1-01-23456-7 · 00112345678 → 001-1234567-8 */
export function formatRnc(v: string | null | undefined): string {
  if (!v) return '—'
  if (v.length === 9) return `${v[0]}-${v.slice(1, 3)}-${v.slice(3, 8)}-${v[8]}`
  if (v.length === 11) return `${v.slice(0, 3)}-${v.slice(3, 10)}-${v[10]}`
  return v
}

export interface PendingActivity { id: string; due_at: string | null; done_at: string | null }
export type FollowUpGroup = 'vencidos' | 'hoy' | 'semana' | 'despues'

export const followUpGroups: { id: FollowUpGroup; label: string }[] = [
  { id: 'vencidos', label: 'Vencidos' },
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Próximos 7 días' },
  { id: 'despues', label: 'Más adelante' },
]

/** Agrupa seguimientos pendientes con fecha según «ahora» (hora local del navegador) */
export function groupFollowUps<T extends PendingActivity>(rows: T[], now = new Date()): Record<FollowUpGroup, T[]> {
  const out: Record<FollowUpGroup, T[]> = { vencidos: [], hoy: [], semana: [], despues: [] }
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startTomorrow = new Date(startToday.getTime() + 86_400_000)
  const in7 = new Date(startToday.getTime() + 8 * 86_400_000)
  for (const r of rows) {
    if (r.done_at || !r.due_at) continue
    const d = new Date(r.due_at)
    if (d < now) out.vencidos.push(r)
    else if (d < startTomorrow) out.hoy.push(r)
    else if (d < in7) out.semana.push(r)
    else out.despues.push(r)
  }
  for (const k of Object.keys(out) as FollowUpGroup[]) out[k].sort((a, b) => String(a.due_at).localeCompare(String(b.due_at)))
  return out
}

export interface OppLike { stage: string; value: number | string; probability: number | string }
/** Totales del embudo abierto: cantidad, valor y valor ponderado por probabilidad */
export function pipelineTotals(rows: OppLike[]) {
  let count = 0, value = 0, weighted = 0
  for (const r of rows) {
    if (!openStages.includes(r.stage as Stage)) continue
    const v = Number(r.value) || 0
    count++; value += v; weighted += (v * (Number(r.probability) || 0)) / 100
  }
  return { count, value: Math.round(value * 100) / 100, weighted: Math.round(weighted * 100) / 100 }
}

/** datetime-local (sin zona) → ISO con la zona del navegador; vacío → null */
export const localToISO = (v: string): string | null => (v ? new Date(v).toISOString() : null)
