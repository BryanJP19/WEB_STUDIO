/**
 * Plazo de respuesta (SLA) de un ticket. La fecha límite la calcula la base
 * (ticket_rules: urgente 4 h, alta 1 día, media 3 días, baja 5 días); aquí solo
 * se presenta. Probado en tickets.test.ts.
 */
export interface SlaTicket { status: string; sla_due_at: string | null; created_at: string }
export type SlaState = 'vencido' | 'por_vencer' | 'a_tiempo' | 'pausado' | 'cerrado'

/** Los tickets abiertos o en progreso corren el plazo; esperando al cliente se pausa */
export function slaState(t: SlaTicket, now = Date.now()): SlaState {
  if (t.status === 'resuelto' || t.status === 'cerrado') return 'cerrado'
  if (t.status === 'esperando_cliente') return 'pausado'
  if (!t.sla_due_at) return 'a_tiempo'
  const due = new Date(t.sla_due_at).getTime()
  if (now > due) return 'vencido'
  const total = due - new Date(t.created_at).getTime()
  // Último cuarto del plazo
  return total > 0 && due - now <= total / 4 ? 'por_vencer' : 'a_tiempo'
}

/** «3 h», «2 d», «45 min» */
export function shortDuration(ms: number): string {
  const min = Math.round(Math.abs(ms) / 60000)
  if (min < 60) return `${min} min`
  const h = Math.round(min / 60)
  if (h < 48) return `${h} h`
  return `${Math.round(h / 24)} d`
}

export function slaLabel(t: SlaTicket, now = Date.now()): string {
  const st = slaState(t, now)
  if (st === 'cerrado') return 'Cerrado'
  if (st === 'pausado') return 'En pausa'
  if (!t.sla_due_at) return 'Sin plazo'
  const diff = new Date(t.sla_due_at).getTime() - now
  return st === 'vencido' ? `Vencido hace ${shortDuration(diff)}` : `Vence en ${shortDuration(diff)}`
}

/** Orden de la bandeja: vencidos, por vencer, a tiempo, en pausa y cerrados; dentro, el plazo más cercano primero */
const rank: Record<SlaState, number> = { vencido: 0, por_vencer: 1, a_tiempo: 2, pausado: 3, cerrado: 4 }
export function sortTickets<T extends SlaTicket>(rows: T[], now = Date.now()): T[] {
  return [...rows].sort((a, b) => rank[slaState(a, now)] - rank[slaState(b, now)]
    || (a.sla_due_at ?? '').localeCompare(b.sla_due_at ?? ''))
}
