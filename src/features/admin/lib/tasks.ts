/** Tareas: orden, vencimiento y avance. Probado en tasks.test.ts. */

export const taskStatuses = ['pendiente', 'en_progreso', 'en_revision', 'bloqueada', 'completada'] as const
export type TaskStatus = (typeof taskStatuses)[number]
const priorityRank: Record<string, number> = { urgente: 0, alta: 1, media: 2, baja: 3 }

export interface TaskLike { status: string; priority: string; due_date: string | null; title?: string }

/** Vencida: abierta y con fecha anterior a hoy (YYYY-MM-DD en hora local) */
export const isOverdue = (t: TaskLike, today: string) => t.status !== 'completada' && !!t.due_date && t.due_date < today

/** Abiertas primero; luego vencidas, prioridad, fecha (sin fecha al final) y título */
export function sortTasks<T extends TaskLike>(tasks: T[], today: string): T[] {
  return [...tasks].sort((a, b) => {
    const done = Number(a.status === 'completada') - Number(b.status === 'completada')
    if (done) return done
    const late = Number(isOverdue(b, today)) - Number(isOverdue(a, today))
    if (late) return late
    const pr = (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9)
    if (pr) return pr
    if (a.due_date !== b.due_date) return !a.due_date ? 1 : !b.due_date ? -1 : a.due_date.localeCompare(b.due_date)
    return (a.title ?? '').localeCompare(b.title ?? '', 'es')
  })
}

/** Estado vecino en el tablero (−1 anterior, +1 siguiente); null en los extremos */
export function neighbourStatus(status: string, dir: -1 | 1): TaskStatus | null {
  const i = taskStatuses.indexOf(status as TaskStatus)
  if (i < 0) return null
  return taskStatuses[i + dir] ?? null
}

/** Avance: % de tareas completadas (null si no hay tareas). Misma regla que project_progress. */
export function progressOf(tasks: { status: string }[]): { total: number; done: number; percent: number | null } {
  const total = tasks.length
  const done = tasks.filter((t) => t.status === 'completada').length
  return { total, done, percent: total ? Math.round((done / total) * 100) : null }
}
