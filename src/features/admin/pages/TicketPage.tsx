import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Lock, MessageCircle, Send } from 'lucide-react'
import { Badge, Button, Checkbox, ErrorState, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { waLink } from '@/services/whatsapp'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { taskPriority, ticketCategories, ticketChannels, ticketStatus, toOptions } from '../lib/labels'
import { slaLabel, slaState } from '../lib/tickets'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { ticketCode, type TicketRow } from './SupportPage'

interface Ticket extends TicketRow { resolved_at: string | null; clients: { name: string; phone?: string | null } | null }
interface Message { id: string; author_id: string | null; from_client: boolean; internal: boolean; body: string; created_at: string }

const toWa = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }
const when = (iso: string) => new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })

export function TicketPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const { can } = useAuth()
  const { team, nameOf } = useTeam()
  const t = useQuery<Ticket>((sb) => sb.from('support_tickets').select('*, clients(name, phone), projects(name)').eq('id', id).single(), [id])
  const msgs = useQuery<Message[]>((sb) => sb.from('support_messages').select('*').eq('ticket_id', id).order('created_at'), [id])
  const [body, setBody] = useState('')
  const [internal, setInternal] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [busy, setBusy] = useState(false)
  const canEdit = can('soporte.editar')

  if (t.error) return <ErrorState message={t.error} onRetry={t.reload} />
  if (!t.data) return <Skeleton height={48} lines={6} />
  const d = t.data
  const closed = d.status === 'cerrado'
  const sla = slaState(d)

  const update = async (patch: Partial<Ticket>, ok: string) => {
    try {
      const r = await mutate<{ id: string }[]>((sb) => sb.from('support_tickets').update(patch).eq('id', id).select('id'))
      if (!r?.length) throw new Error('No se guardó: tu usuario no tiene permiso.')
      toast.show(ok, 'success'); t.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const send = async () => {
    if (!body.trim()) return
    setBusy(true)
    try {
      await mutate((sb) => sb.from('support_messages').insert({ ticket_id: id, body: body.trim().slice(0, 4000), internal }))
      // Al responder al cliente se suele quedar esperando su confirmación
      if (!internal && waiting && ['abierto', 'en_progreso'].includes(d.status)) {
        await mutate((sb) => sb.from('support_tickets').update({ status: 'esperando_cliente' }).eq('id', id).select('id'))
      } else if (!internal && d.status === 'abierto') {
        await mutate((sb) => sb.from('support_tickets').update({ status: 'en_progreso' }).eq('id', id).select('id'))
      }
      setBody(''); toast.show(internal ? 'Nota interna guardada' : 'Respuesta enviada al portal del cliente', 'success'); msgs.reload(); t.reload()
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(false) }
  }

  return (
    <AdminPage title={`${ticketCode(d.number)} · ${d.subject}`} description={`${d.clients?.name ?? 'Cliente'} · ${ticketCategories[d.category]} · llegó por ${ticketChannels[d.channel]?.toLowerCase()}`}
      actions={<Button to="/admin/soporte" variant="ghost" iconLeft={<ArrowLeft size={18} />}>Soporte</Button>}>
      <div className="cluster">
        <StatusBadge map={ticketStatus} value={d.status} />
        <StatusBadge map={taskPriority} value={d.priority} />
        <Badge tone={sla === 'vencido' ? 'danger' : sla === 'por_vencer' ? 'warning' : 'neutral'}>{slaLabel(d)}</Badge>
        {can('crm.ver') && <Button size="sm" variant="ghost" to={`/admin/clientes/${d.client_id}`}>Ver cliente</Button>}
        {d.project_id && can('proyectos.ver') && <Button size="sm" variant="ghost" to={`/admin/proyectos/${d.project_id}`}>{d.projects?.name ?? 'Proyecto'}</Button>}
      </div>

      <div className="adm-grid-2 adm-ticket">
        <section className="adm-panel" aria-labelledby="t-conv">
          <h2 id="t-conv">Conversación</h2>
          <ol className="adm-chat">
            {(msgs.data ?? []).map((m) => (
              <li key={m.id} className={m.from_client ? 'is-client' : m.internal ? 'is-internal' : 'is-team'}>
                <p className="adm-chat__meta">{m.from_client ? d.clients?.name ?? 'Cliente' : m.author_id ? nameOf(m.author_id) : 'Equipo'}{m.internal && <> · <Lock size={12} aria-hidden="true" /> nota interna</>} · {when(m.created_at)}</p>
                <p className="adm-prewrap">{m.body}</p>
              </li>
            ))}
            {msgs.data?.length === 0 && <li className="adm-muted">Sin mensajes todavía.</li>}
          </ol>
          {canEdit && !closed && (
            <form className="adm-form" onSubmit={(e) => { e.preventDefault(); void send() }}>
              <Textarea label={internal ? 'Nota interna (el cliente no la ve)' : 'Respuesta al cliente'} rows={4} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000}
                hint={internal ? undefined : 'El cliente la verá en su portal.'} />
              <div className="cluster">
                <Checkbox label="Nota interna" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                {!internal && <Checkbox label="Quedar esperando su respuesta" checked={waiting} onChange={(e) => setWaiting(e.target.checked)} />}
                <Button type="submit" iconLeft={internal ? <Lock size={16} /> : <Send size={16} />} loading={busy} disabled={!body.trim()}>{internal ? 'Guardar nota' : 'Responder'}</Button>
              </div>
            </form>
          )}
          {closed && <p className="adm-muted">Ticket cerrado. Si el cliente necesita algo más, abrirá uno nuevo.</p>}
        </section>

        <section className="adm-panel" aria-labelledby="t-gest">
          <h2 id="t-gest">Gestión</h2>
          {canEdit ? (
            <div className="adm-form__grid">
              <Select label="Estado" options={toOptions(ticketStatus)} value={d.status} onChange={(e) => void update({ status: e.target.value }, 'Estado actualizado')} />
              <Select label="Prioridad" options={toOptions(taskPriority)} value={d.priority} onChange={(e) => void update({ priority: e.target.value }, 'Prioridad actualizada; el plazo se recalculó')} />
              <Select label="Responsable" className="adm-form__full" placeholder="Sin asignar" options={team.map((m) => ({ value: m.id, label: m.name }))} value={d.assignee_id ?? ''}
                onChange={(e) => void update({ assignee_id: e.target.value || null }, 'Responsable actualizado')} />
            </div>
          ) : <p className="adm-muted">Responsable: {nameOf(d.assignee_id)}</p>}
          <div className="adm-stats">
            <StatCard label="Abierto" value={new Date(d.created_at).toLocaleDateString('es-DO', { dateStyle: 'medium' })} />
            <StatCard label="Primera respuesta" value={d.first_response_at ? when(d.first_response_at) : 'Pendiente'} tone={d.first_response_at ? 'success' : 'warning'} />
          </div>
          {d.clients?.phone && <Button variant="whatsapp" href={waLink(`Hola, te escribo por tu solicitud ${ticketCode(d.number)} «${d.subject}».`, toWa(d.clients.phone))} external iconLeft={<MessageCircle size={16} />}>Escribir por WhatsApp</Button>}
          <p className="adm-muted">Lo que respondas aquí lo ve el cliente en su portal (<Link to="/portal">/portal</Link>); las notas internas, nunca.</p>
        </section>
      </div>
    </AdminPage>
  )
}
