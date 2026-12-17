import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Button, EmptyState, ErrorState, Input, Modal, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { activeProjectStatuses, projectStatus, toOptions } from '../lib/labels'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { canSeeMoney } from '../auth/roles'

interface Project {
  id: string; name: string; status: string; client_id: string; start_date: string | null; due_date: string | null
  clients: { name: string } | null; project_members: { user_id: string; is_lead: boolean }[]
}
interface Progress { project_id: string; tasks_total: number; tasks_done: number; tasks_overdue: number; percent: number | null }
interface NewProject { name: string; client_id: string; status: string; lead_id: string; start_date: string; due_date: string; agreed_amount: string; notes: string }

export function ProjectsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : ''
  const money = canSeeMoney(can)
  const [params, setParams] = useSearchParams()
  const status = params.get('estado') ?? ''
  const mine = params.get('mios') === '1'
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const { team, nameOf } = useTeam()
  const projects = useQuery<Project[]>((sb) => sb.from('projects').select('id, name, status, client_id, start_date, due_date, clients(name), project_members(user_id, is_lead)').order('created_at', { ascending: false }).limit(1000), [])
  const progress = useQuery<Progress[]>((sb) => (can('tareas.ver') ? sb.from('project_progress').select('*') : Promise.resolve({ data: [], error: null })), [])
  const amounts = useQuery<{ project_id: string; agreed_amount: number }[]>((sb) => (money ? sb.from('project_financials').select('project_id, agreed_amount') : Promise.resolve({ data: [], error: null })), [money])
  const progOf = useMemo(() => new Map((progress.data ?? []).map((p) => [p.project_id, p])), [progress.data])
  const amountOf = useMemo(() => new Map((amounts.data ?? []).map((a) => [a.project_id, Number(a.agreed_amount)])), [amounts.data])
  const today = toISODate(new Date())

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }
  const all = projects.data ?? []
  const late = (p: Project) => activeProjectStatuses.includes(p.status) && !!p.due_date && p.due_date < today
  const term = q.trim().toLowerCase()
  const rows = all.filter((p) => (!status || p.status === status) && (!mine || p.project_members.some((m) => m.user_id === me))
    && (!term || `${p.name} ${p.clients?.name ?? ''}`.toLowerCase().includes(term)))

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<NewProject>({
    defaultValues: { name: '', client_id: '', status: 'prospecto', lead_id: '', start_date: '', due_date: '', agreed_amount: '0', notes: '' },
  })
  const clients = useQuery<{ id: string; name: string }[]>((sb) => (creating ? sb.from('clients').select('id, name').order('name').limit(1000) : Promise.resolve({ data: [], error: null })), [creating])
  const create = async (v: NewProject) => {
    if (v.start_date && v.due_date && v.due_date < v.start_date) { toast.show('La entrega no puede ser anterior al inicio', 'error'); return }
    try {
      const id = await mutate<string>((sb) => sb.rpc('create_project', { p: { ...v, name: v.name.trim(), agreed_amount: money ? v.agreed_amount : '' } }))
      setCreating(false); reset()
      if (id) navigate(`/admin/proyectos/${id}`)
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Proyectos" description={can('proyectos.administrar') ? 'Del prospecto a la entrega: estado, equipo, tareas y avance.' : 'Los proyectos en los que estás asignado.'}
      actions={can('proyectos.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setCreating(true)}>Nuevo proyecto</Button> : undefined}>
      <div className="adm-toolbar">
        <Input label="Buscar" className="adm-filter" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Proyecto o cliente…" />
        <Select label="Estado" className="adm-filter" placeholder="Todos" options={toOptions(projectStatus)} value={status} onChange={(e) => setFilter('estado', e.target.value)} />
        <Select label="Mostrar" className="adm-filter" options={[{ value: '', label: 'Todos los visibles' }, { value: '1', label: 'Solo en los que estoy' }]} value={mine ? '1' : ''} onChange={(e) => setFilter('mios', e.target.value)} />
      </div>
      <div className="adm-stats">
        <StatCard label="En curso" value={all.filter((p) => activeProjectStatuses.includes(p.status)).length} />
        <StatCard label="Atrasados" value={all.filter(late).length} tone={all.some(late) ? 'danger' : undefined} hint="Entrega vencida y sin terminar" />
        <StatCard label="Por iniciar" value={all.filter((p) => ['prospecto', 'cotizacion'].includes(p.status)).length} />
        <StatCard label="Completados / entregados" value={all.filter((p) => ['completado', 'entregado'].includes(p.status)).length} tone="success" />
      </div>

      {projects.error ? <ErrorState message={projects.error} onRetry={projects.reload} /> : !projects.data ? <Skeleton height={44} lines={5} /> : rows.length === 0 ? (
        <EmptyState title={all.length ? 'Ningún proyecto con estos filtros' : 'Sin proyectos'}
          description={all.length ? undefined : can('proyectos.crear') ? 'Crea uno o convierte una cotización aceptada.' : 'Cuando te asignen a un proyecto o a una tarea, aparecerá aquí.'} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr>
              <th scope="col">Proyecto</th><th scope="col">Estado</th><th scope="col">Responsable</th><th scope="col">Avance</th><th scope="col">Entrega</th>
              {money && <th scope="col" className="is-end">Acordado</th>}
            </tr></thead>
            <tbody>
              {rows.map((p) => {
                const pr = progOf.get(p.id)
                const lead = p.project_members.find((m) => m.is_lead)
                return (
                  <tr key={p.id} className="is-link" onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) navigate(`/admin/proyectos/${p.id}`) }}>
                    <td data-label="Proyecto"><span><Link to={`/admin/proyectos/${p.id}`}>{p.name}</Link>{p.clients?.name && <small className="adm-muted"><br />{p.clients.name}</small>}</span></td>
                    <td data-label="Estado"><StatusBadge map={projectStatus} value={p.status} /></td>
                    <td data-label="Responsable">{lead ? nameOf(lead.user_id) : <span className="adm-muted">Sin responsable</span>}</td>
                    <td data-label="Avance">
                      {pr && pr.tasks_total > 0 ? (
                        <span className="adm-progress" title={`${pr.tasks_done} de ${pr.tasks_total} tareas`}>
                          <span className="adm-bar adm-bar--ok" aria-hidden="true"><span style={{ width: `${pr.percent ?? 0}%` }} /></span>
                          <small>{pr.percent} %{pr.tasks_overdue > 0 && <span className="adm-neg"> · {pr.tasks_overdue} {pr.tasks_overdue === 1 ? 'vencida' : 'vencidas'}</span>}</small>
                        </span>
                      ) : <span className="adm-muted">Sin tareas</span>}
                    </td>
                    <td data-label="Entrega">{p.due_date ? <span className={late(p) ? 'adm-neg' : undefined}>{late(p) ? 'Atrasado · ' : ''}{formatDate(p.due_date)}</span> : '—'}</td>
                    {money && <td data-label="Acordado" className="is-end">{formatDOP(amountOf.get(p.id) ?? 0)}</td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nuevo proyecto" size="lg"
        description="Si el cliente aceptó una cotización, conviértela desde la cotización: el monto y las facturas quedan enlazados.">
        <form className="adm-form" onSubmit={handleSubmit(create)} noValidate>
          <div className="adm-form__grid">
            <Input label="Nombre del proyecto" className="adm-form__full" required error={errors.name?.message} {...register('name', { required: 'Obligatorio', minLength: { value: 2, message: 'Mínimo 2 caracteres' }, maxLength: { value: 160, message: 'Máximo 160' } })} />
            <Select label="Cliente" required placeholder={clients.loading ? 'Cargando…' : 'Selecciona…'} error={errors.client_id?.message}
              options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name }))} {...register('client_id', { required: 'Elige un cliente' })} />
            <Select label="Estado" options={toOptions(projectStatus)} {...register('status')} />
            <Select label="Responsable" placeholder="Sin responsable" options={team.map((m) => ({ value: m.id, label: m.name }))} {...register('lead_id')} />
            {money && <Input label="Monto acordado (RD$)" type="number" min={0} step="any" error={errors.agreed_amount?.message} {...register('agreed_amount', { min: { value: 0, message: 'No puede ser negativo' } })} hint="Solo lo ven administración, comercial y finanzas." />}
            <Input label="Inicio" type="date" {...register('start_date')} />
            <Input label="Entrega estimada" type="date" {...register('due_date')} />
            <Textarea label="Notas" className="adm-form__full" rows={3} {...register('notes', { maxLength: 4000 })} />
          </div>
          <div className="adm-form__actions">
            <Button type="button" variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button>
            <Button type="submit" loading={isSubmitting}>Crear proyecto</Button>
          </div>
        </form>
      </Modal>
    </AdminPage>
  )
}
