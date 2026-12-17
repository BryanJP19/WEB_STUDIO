import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CalendarClock, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button, EmptyState, ErrorState, Modal, Select, Skeleton, useToast } from '@/components/ui'
import { formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { TaskForm, taskPayload, type TaskRow, type TaskValues } from '../components/TaskForm'
import { mutate, useQuery } from '../lib/data'
import { isOverdue, neighbourStatus, sortTasks, taskStatuses } from '../lib/tasks'
import { taskPriority, taskStatus, toOptions } from '../lib/labels'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'

/** Tablero de tareas de todos los proyectos visibles. El desarrollador ve solo los suyos (RLS). */
export function TasksPage() {
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : ''
  const seesAll = can('proyectos.administrar')
  const [params, setParams] = useSearchParams()
  // Quien solo ve sus proyectos empieza por «Mis tareas»
  const who = params.get('de') ?? (seesAll ? '' : 'yo')
  const project = params.get('proyecto') ?? ''
  const priority = params.get('prioridad') ?? ''
  const [editing, setEditing] = useState<TaskRow | 'new' | null>(null)
  const { team, nameOf } = useTeam()
  const tasks = useQuery<TaskRow[]>((sb) => sb.from('project_tasks').select('id, project_id, title, description, status, priority, assignee_id, due_date, estimated_hours, completed_at, projects(name)').order('created_at', { ascending: false }).limit(2000), [])
  const projects = useQuery<{ id: string; name: string; status: string }[]>((sb) => sb.from('projects').select('id, name, status').order('name'), [])
  const today = toISODate(new Date())
  const canEdit = can('tareas.editar')

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (key === 'de' && value === (seesAll ? '' : 'yo')) next.delete(key)
    else if (value || key === 'de') next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }

  const rows = useMemo(() => sortTasks((tasks.data ?? []).filter((t) =>
    (!who || (who === 'yo' ? t.assignee_id === me : who === 'nadie' ? !t.assignee_id : t.assignee_id === who))
    && (!project || t.project_id === project) && (!priority || t.priority === priority)), today), [tasks.data, who, me, project, priority, today])
  const open = rows.filter((t) => t.status !== 'completada')
  const overdue = open.filter((t) => isOverdue(t, today))

  const move = async (t: TaskRow, status: string) => {
    try {
      const done = await mutate<{ id: string }[]>((sb) => sb.from('project_tasks').update({ status }).eq('id', t.id).select('id'))
      if (!done?.length) throw new Error('No se movió: no tienes permiso sobre esta tarea.')
      tasks.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const save = async (v: TaskValues) => {
    try {
      if (editing === 'new') await mutate((sb) => sb.from('project_tasks').insert(taskPayload(v)).select('id'))
      else if (editing) {
        const done = await mutate<{ id: string }[]>((sb) => sb.from('project_tasks').update(taskPayload(v)).eq('id', editing.id).select('id'))
        if (!done?.length) throw new Error('No se guardó: no tienes permiso sobre esta tarea.')
      }
      toast.show('Tarea guardada', 'success'); setEditing(null); tasks.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const remove = async () => {
    if (!editing || editing === 'new') return
    try {
      const done = await mutate<{ id: string }[]>((sb) => sb.from('project_tasks').delete().eq('id', editing.id).select('id'))
      if (!done?.length) throw new Error('No se eliminó: tu usuario no tiene permiso.')
      toast.show('Tarea eliminada', 'success'); setEditing(null); tasks.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const whoOptions = [{ value: 'yo', label: 'Mis tareas' }, { value: 'nadie', label: 'Sin asignar' }, ...team.filter((m) => m.id !== me).map((m) => ({ value: m.id, label: m.name }))]
  const activeProjects = (projects.data ?? []).filter((p) => !['cancelado', 'entregado'].includes(p.status))

  return (
    <AdminPage title="Tareas" description={seesAll ? 'Todas las tareas de los proyectos, por estado.' : 'Las tareas de los proyectos en los que estás.'}
      actions={can('tareas.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setEditing('new')} disabled={!activeProjects.length}>Nueva tarea</Button> : undefined}>
      <div className="adm-toolbar">
        <Select label="Responsable" className="adm-filter" placeholder="Todas" options={whoOptions} value={who} onChange={(e) => setFilter('de', e.target.value)} />
        <Select label="Proyecto" className="adm-filter" placeholder="Todos" options={(projects.data ?? []).map((p) => ({ value: p.id, label: p.name }))} value={project} onChange={(e) => setFilter('proyecto', e.target.value)} />
        <Select label="Prioridad" className="adm-filter" placeholder="Todas" options={toOptions(taskPriority)} value={priority} onChange={(e) => setFilter('prioridad', e.target.value)} />
      </div>
      <div className="adm-stats">
        <StatCard label="Abiertas" value={open.length} />
        <StatCard label="Vencidas" value={overdue.length} tone={overdue.length ? 'danger' : undefined} />
        <StatCard label="Bloqueadas" value={open.filter((t) => t.status === 'bloqueada').length} tone={open.some((t) => t.status === 'bloqueada') ? 'warning' : undefined} />
        <StatCard label="Urgentes o altas" value={open.filter((t) => ['urgente', 'alta'].includes(t.priority)).length} />
      </div>

      {tasks.error ? <ErrorState message={tasks.error} onRetry={tasks.reload} /> : !tasks.data ? <Skeleton height={120} lines={3} /> : tasks.data.length === 0 ? (
        <EmptyState title="Sin tareas" description={activeProjects.length ? 'Crea la primera con «Nueva tarea».' : 'Primero necesitas un proyecto en el que estés asignado.'} />
      ) : (
        <div className="adm-kanban adm-kanban--tasks" role="list" aria-label="Tareas por estado">
          {taskStatuses.map((st) => {
            const col = rows.filter((t) => t.status === st)
            return (
              <section key={st} role="listitem" className={`adm-kanban__col is-task-${st}`} aria-labelledby={`tk-${st}`}>
                <header><h2 id={`tk-${st}`}>{taskStatus[st]?.label} <span className="adm-muted">{col.length}</span></h2></header>
                {col.length === 0 ? <p className="adm-kanban__empty">Sin tareas</p> : (
                  <ul>
                    {col.map((t) => {
                      const prev = neighbourStatus(t.status, -1), next = neighbourStatus(t.status, 1)
                      const late = isOverdue(t, today)
                      return (
                        <li key={t.id} className={`adm-card${late ? ' is-late' : ''}`}>
                          <button type="button" className="adm-card__title" onClick={() => setEditing(t)}>{t.title}</button>
                          <p className="adm-muted"><Link to={`/admin/proyectos/${t.project_id}`}>{t.projects?.name ?? 'Proyecto'}</Link> · {nameOf(t.assignee_id)}</p>
                          <p className="adm-card__meta">
                            <StatusBadge map={taskPriority} value={t.priority} />
                            {t.due_date && <span className={late ? 'adm-neg' : 'adm-muted'}><CalendarClock size={13} aria-hidden="true" /> {late ? 'Vencida · ' : ''}{formatDate(t.due_date)}</span>}
                            {t.estimated_hours != null && <span className="adm-muted">{Number(t.estimated_hours)} h</span>}
                          </p>
                          {canEdit && (
                            <div className="adm-card__actions">
                              <button type="button" className="icon-btn" disabled={!prev} onClick={() => prev && void move(t, prev)} aria-label={`Mover «${t.title}» a ${prev ? taskStatus[prev]?.label : 'la columna anterior'}`}><ChevronLeft size={16} /></button>
                              <button type="button" className="icon-btn" disabled={!next} onClick={() => next && void move(t, next)} aria-label={`Mover «${t.title}» a ${next ? taskStatus[next]?.label : 'la columna siguiente'}`}><ChevronRight size={16} /></button>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nueva tarea' : 'Tarea'} size="lg">
        {editing !== null && (
          <TaskForm team={team} projects={editing === 'new' ? activeProjects : undefined}
            initial={editing === 'new' ? { project_id: project, assignee_id: who === 'yo' ? me : who && who !== 'nadie' ? who : '' } : editing}
            onSubmit={editing !== 'new' && !canEdit ? async () => setEditing(null) : save} onCancel={() => setEditing(null)}
            onDelete={editing !== 'new' && can('tareas.eliminar') ? () => void remove() : undefined}
            submitLabel={editing === 'new' ? 'Crear tarea' : canEdit ? 'Guardar tarea' : 'Cerrar'} />
        )}
      </Modal>
    </AdminPage>
  )
}
