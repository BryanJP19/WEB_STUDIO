import { describe, expect, it } from 'vitest'
import { isOverdue, neighbourStatus, progressOf, sortTasks } from './tasks'

const today = '2026-12-16'
const t = (title: string, status: string, priority: string, due_date: string | null) => ({ title, status, priority, due_date })

describe('isOverdue', () => {
  it('solo abiertas con fecha pasada', () => {
    expect(isOverdue(t('a', 'pendiente', 'media', '2026-12-15'), today)).toBe(true)
    expect(isOverdue(t('a', 'pendiente', 'media', today), today)).toBe(false)
    expect(isOverdue(t('a', 'completada', 'media', '2026-01-01'), today)).toBe(false)
    expect(isOverdue(t('a', 'bloqueada', 'media', null), today)).toBe(false)
  })
})

describe('sortTasks', () => {
  it('vencidas, prioridad, fecha y completadas al final', () => {
    const sorted = sortTasks([
      t('hecha', 'completada', 'urgente', '2026-01-01'),
      t('baja pronto', 'pendiente', 'baja', '2026-12-17'),
      t('alta sin fecha', 'pendiente', 'alta', null),
      t('alta mañana', 'en_progreso', 'alta', '2026-12-17'),
      t('vencida baja', 'pendiente', 'baja', '2026-12-01'),
    ], today).map((x) => x.title)
    expect(sorted).toEqual(['vencida baja', 'alta mañana', 'alta sin fecha', 'baja pronto', 'hecha'])
  })
})

describe('neighbourStatus', () => {
  it('se mueve por el tablero sin salirse', () => {
    expect(neighbourStatus('pendiente', -1)).toBeNull()
    expect(neighbourStatus('pendiente', 1)).toBe('en_progreso')
    expect(neighbourStatus('bloqueada', 1)).toBe('completada')
    expect(neighbourStatus('completada', 1)).toBeNull()
    expect(neighbourStatus('otro', 1)).toBeNull()
  })
})

describe('progressOf (misma regla que project_progress)', () => {
  it('redondea y no divide entre cero', () => {
    expect(progressOf([])).toEqual({ total: 0, done: 0, percent: null })
    expect(progressOf([{ status: 'completada' }, { status: 'pendiente' }, { status: 'en_revision' }])).toEqual({ total: 3, done: 1, percent: 33 })
  })
})
