import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { Plus } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Input, Modal, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { openTicketStatuses, taskPriority, ticketCategories, ticketChannels, ticketStatus, toOptions } from '../lib/labels'
import { slaLabel, slaState, sortTickets } from '../lib/tickets'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'

export interface TicketRow {
  id: string; number: number; subject: string; status: string; priority: string; category: string; channel: string
  client_id: string; project_id: string | null; assignee_id: string | null; sla_due_at: string | null; first_response_at: string | null
  created_at: string; updated_at: string; clients: { name: string } | null; projects: { name: string } | null
}
interface NewTicket { client_id: string; project_id: string; subject: string; body: string; category: string; priority: string; channel: string; assignee_id: string }

export const ticketCode = (n: number) => `TK-${String(n).padStart(4, '0')}`
const slaTone = { vencido: 'danger', por_vencer: 'warning', a_tiempo: 'neutral', pausado: 'neutral', cerrado: 'neutral' } as const

export function SupportPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : ''
  const [params, setParams] = useSearchParams()
  const view = params.get('ver') ?? 'abiertos'
  const who = params.get('de') ?? ''
  const [creating, setCreating] = useState(false)
  const { team, nameOf } = useTeam()
  const tickets = useQuery<TicketRow[]>((sb) => sb.from('support_tickets').select('*, clients(name), projects(name)').order('updated_at', { ascending: false }).limit(2000), [])
  const clients = useQuery<{ id: string; name: string }[]>((sb) => (creating && can('crm.ver') ? sb.from('clients').select('id, name').order('name') : Promise.resolve({ data: [], error: null })), [creating])
  // Hora de referencia para los plazos (fija durante la visita; se recalcula al recargar)
  const [now] = useState(() => Date.now())

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }
  const all = tickets.data ?? []
  const open = all.filter((t) => openTicketStatuses.includes(t.status))
  const rows = useMemo(() => sortTickets((tickets.data ?? []).filter((t) =>
    (view === 'todos' || (view === 'abiertos' ? openTicketStatuses.includes(t.status) : t.status === view))
    && (!who || (who === 'yo' ? t.assignee_id === me : who === 'nadie' ? !t.assignee_id : t.assignee_id === who))), now),
  [tickets.data, view, who, me, now])

  const { register, handleSubmit, control, reset, formState: { errors, isSubmitting } } = useForm<NewTicket>({
    defaultValues: { client_id: '', project_id: '', subject: '', body: '', category: 'consulta', priority: 'media', channel: 'whatsapp', assignee_id: '' },
  })
  const clientId = useWatch({ control, name: 'client_id' })
  const projects = useQuery<{ id: string; name: string }[]>((sb) => (clientId ? sb.from('projects').select('id, name').eq('client_id', clientId) : Promise.resolve({ data: [], error: null })), [clientId])
  const create = async (v: NewTicket) => {
    try {
      const row = await mutate<{ id: string }>((sb) => sb.from('support_tickets').insert({
        client_id: v.client_id, project_id: v.project_id || null, subject: v.subject.trim(), category: v.category, priority: v.priority,
        channel: v.channel, assignee_id: v.assignee_id || null,
      }).select('id').single())
      if (!row) throw new Error('No se creó el ticket')
      if (v.body.trim()) await mutate((sb) => sb.from('support_messages').insert({ ticket_id: row.id, body: v.body.trim().slice(0, 4000), internal: true }))
      setCreating(false); reset(); navigate(`/admin/soporte/${row.id}`)
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Soporte" description="Solicitudes de clientes con plazo de respuesta. Las que llegan del portal aparecen aquí solas."
      actions={can('soporte.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setCreating(true)}>Nuevo ticket</Button> : undefined}>
      <div className="adm-toolbar">
        <Select label="Ver" className="adm-filter" options={[{ value: 'abiertos', label: 'Abiertos' }, ...toOptions(ticketStatus), { value: 'todos', label: 'Todos' }]}
          value={view} onChange={(e) => setFilter('ver', e.target.value === 'abiertos' ? '' : e.target.value)} />
        <Select label="Responsable" className="adm-filter" placeholder="Todos" value={who} onChange={(e) => setFilter('de', e.target.value)}
          options={[{ value: 'yo', label: 'Asignados a mí' }, { value: 'nadie', label: 'Sin asignar' }, ...team.filter((m) => m.id !== me).map((m) => ({ value: m.id, label: m.name }))]} />
      </div>
      <div className="adm-stats">
        <StatCard label="Abiertos" value={open.length} />
        <StatCard label="Plazo vencido" value={open.filter((t) => slaState(t, now) === 'vencido').length} tone={open.some((t) => slaState(t, now) === 'vencido') ? 'danger' : undefined} />
        <StatCard label="Sin asignar" value={open.filter((t) => !t.assignee_id).length} tone={open.some((t) => !t.assignee_id) ? 'warning' : undefined} />
        <StatCard label="Esperando al cliente" value={open.filter((t) => t.status === 'esperando_cliente').length} />
      </div>

      {tickets.error ? <ErrorState message={tickets.error} onRetry={tickets.reload} /> : !tickets.data ? <Skeleton height={44} lines={5} /> : rows.length === 0 ? (
        <EmptyState title={all.length ? 'Nada en esta vista' : 'Sin tickets'} description={all.length ? undefined : 'Cuando un cliente escriba desde su portal, o crees un ticket, aparecerá aquí.'} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Ticket</th><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Prioridad</th><th scope="col">Plazo</th><th scope="col">Responsable</th></tr></thead>
            <tbody>
              {rows.map((t) => {
                const sla = slaState(t, now)
                return (
                  <tr key={t.id} className="is-link" onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) navigate(`/admin/soporte/${t.id}`) }}>
                    <td data-label="Ticket"><span><Link to={`/admin/soporte/${t.id}`}>{ticketCode(t.number)}</Link> {t.subject}<br /><small className="adm-muted">{ticketCategories[t.category]} · {ticketChannels[t.channel]}{t.projects ? ` · ${t.projects.name}` : ''}</small></span></td>
                    <td data-label="Cliente">{t.clients?.name ?? '—'}</td>
                    <td data-label="Estado"><StatusBadge map={ticketStatus} value={t.status} /></td>
                    <td data-label="Prioridad"><StatusBadge map={taskPriority} value={t.priority} /></td>
                    <td data-label="Plazo"><Badge tone={slaTone[sla]}>{slaLabel(t, now)}</Badge>{!t.first_response_at && openTicketStatuses.includes(t.status) && <small className="adm-muted"><br />Sin responder</small>}</td>
                    <td data-label="Responsable">{t.assignee_id ? nameOf(t.assignee_id) : <span className="adm-muted">Sin asignar</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nuevo ticket" size="lg" description="Para lo que llega por WhatsApp, correo o teléfono. Lo del portal se crea solo.">
        <form className="adm-form" onSubmit={handleSubmit(create)} noValidate>
          <div className="adm-form__grid">
            <Select label="Cliente" required placeholder="Selecciona…" error={errors.client_id?.message} options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
              {...register('client_id', { required: 'Elige un cliente' })} />
            <Select label="Proyecto (opcional)" placeholder="Sin proyecto" options={(projects.data ?? []).map((p) => ({ value: p.id, label: p.name }))} {...register('project_id')} />
            <Input label="Asunto" className="adm-form__full" required error={errors.subject?.message} {...register('subject', { required: 'Escribe el asunto', minLength: { value: 3, message: 'Mínimo 3 caracteres' }, maxLength: { value: 160, message: 'Máximo 160' } })} />
            <Select label="Tipo" options={toOptions(ticketCategories)} {...register('category')} />
            <Select label="Prioridad" options={toOptions(taskPriority)} {...register('priority')} hint="Urgente: 4 h · Alta: 1 día · Media: 3 días · Baja: 5 días" />
            <Select label="Llegó por" options={toOptions(ticketChannels).filter((o) => o.value !== 'portal')} {...register('channel')} />
            <Select label="Responsable" placeholder="Sin asignar" options={team.map((m) => ({ value: m.id, label: m.name }))} {...register('assignee_id')} />
            <Textarea label="Qué pidió el cliente" className="adm-form__full" rows={4} {...register('body', { maxLength: 4000 })} hint="Se guarda como nota interna; al cliente le respondes desde el ticket." />
          </div>
          <div className="adm-form__actions">
            <Button type="button" variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button>
            <Button type="submit" loading={isSubmitting}>Crear ticket</Button>
          </div>
        </form>
      </Modal>
    </AdminPage>
  )
}
