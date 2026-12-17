import { useForm } from 'react-hook-form'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { taskPriority, taskStatus, toOptions } from '../lib/labels'
import type { TeamMember } from '../lib/team'

export interface TaskRow {
  id: string; project_id: string; title: string; description: string | null; status: string; priority: string
  assignee_id: string | null; due_date: string | null; estimated_hours: number | null; completed_at: string | null
  projects?: { name: string } | null
}
export interface TaskValues { project_id: string; title: string; description: string; status: string; priority: string; assignee_id: string; due_date: string; estimated_hours: string }

/** Payload para insertar o actualizar (vacíos → null) */
export function taskPayload(v: TaskValues) {
  return {
    project_id: v.project_id, title: v.title.trim().slice(0, 200), description: v.description.trim() || null, status: v.status,
    priority: v.priority, assignee_id: v.assignee_id || null, due_date: v.due_date || null,
    estimated_hours: v.estimated_hours === '' ? null : Number(v.estimated_hours),
  }
}

/**
 * Formulario de una tarea. Con `projects` deja elegir el proyecto (tablero de tareas);
 * sin él, la tarea pertenece al proyecto fijado en `initial.project_id`.
 * Asignar a alguien lo añade al equipo del proyecto (lo hace la base).
 */
export function TaskForm({ initial, team, projects, onSubmit, onCancel, onDelete, submitLabel = 'Guardar tarea' }: {
  initial: Partial<TaskRow>; team: TeamMember[]; projects?: { id: string; name: string }[]
  onSubmit: (v: TaskValues) => Promise<void>; onCancel: () => void; onDelete?: () => void; submitLabel?: string
}) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<TaskValues>({
    defaultValues: {
      project_id: initial.project_id ?? '', title: initial.title ?? '', description: initial.description ?? '', status: initial.status ?? 'pendiente',
      priority: initial.priority ?? 'media', assignee_id: initial.assignee_id ?? '', due_date: initial.due_date ?? '',
      estimated_hours: initial.estimated_hours == null ? '' : String(initial.estimated_hours),
    },
  })
  return (
    <form className="adm-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="adm-form__grid">
        <Input label="Tarea" className="adm-form__full" required autoFocus error={errors.title?.message}
          {...register('title', { required: 'Describe la tarea', validate: (v) => v.trim().length > 0 || 'Describe la tarea', maxLength: { value: 200, message: 'Máximo 200 caracteres' } })} />
        {projects && <Select label="Proyecto" className="adm-form__full" required placeholder="Elige un proyecto" error={errors.project_id?.message}
          options={projects.map((p) => ({ value: p.id, label: p.name }))} {...register('project_id', { required: 'Elige un proyecto' })} />}
        <Select label="Estado" options={toOptions(taskStatus)} {...register('status')} />
        <Select label="Prioridad" options={toOptions(taskPriority)} {...register('priority')} />
        <Select label="Responsable" placeholder="Sin asignar" options={team.map((m) => ({ value: m.id, label: m.name }))} {...register('assignee_id')}
          hint="Si no está en el equipo del proyecto, se añade." />
        <Input label="Fecha límite" type="date" {...register('due_date')} />
        <Input label="Horas estimadas" type="number" min={0} max={999} step="0.5" error={errors.estimated_hours?.message}
          {...register('estimated_hours', { min: { value: 0, message: 'No puede ser negativo' }, max: { value: 999, message: 'Máximo 999' } })} />
        <Textarea label="Detalles" className="adm-form__full" rows={4} {...register('description', { maxLength: { value: 4000, message: 'Máximo 4 000 caracteres' } })} error={errors.description?.message} />
      </div>
      <div className="adm-form__actions">
        {onDelete && <Button type="button" variant="ghost" onClick={onDelete}>Eliminar tarea</Button>}
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={isSubmitting}>{submitLabel}</Button>
      </div>
    </form>
  )
}
