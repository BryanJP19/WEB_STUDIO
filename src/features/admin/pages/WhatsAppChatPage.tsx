import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { AlertCircle, ArrowLeft, Check, CheckCheck, Clock, MessageCircle, Send } from 'lucide-react'
import { Badge, Button, ErrorState, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { waLink } from '@/services/whatsapp'
import { AdminPage, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { waConversationStatus, waKinds, waMessageStatus } from '../lib/labels'
import { formatWaPhone, replyWindow } from '../lib/whatsapp'
import { waSend } from '../lib/waApi'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { waName, type WaConversation } from './WhatsAppPage'
import { WaConnectionNotice, useWaConnection } from './WhatsAppConnection'

interface WaMessage {
  id: string; direction: 'entrante' | 'saliente'; kind: string; body: string | null; status: string
  error: string | null; author_id: string | null; sent_at: string
}

const when = (iso: string) => new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })

function StatusIcon({ status }: { status: string }) {
  const label = waMessageStatus[status] ?? status
  const Icon = status === 'pendiente' ? Clock : status === 'enviado' ? Check : status === 'fallido' ? AlertCircle : CheckCheck
  return <span className={`adm-wastatus is-${status}`} title={label}><Icon size={13} aria-hidden="true" /> {label}</span>
}

export function WhatsAppChatPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const { can } = useAuth()
  const { team, nameOf } = useTeam()
  const connection = useWaConnection()
  const conv = useQuery<WaConversation>((sb) => sb.from('wa_conversations').select('*, clients(name), leads(name, status)').eq('id', id).single(), [id])
  const msgs = useQuery<WaMessage[]>((sb) => sb.from('wa_messages').select('id, direction, kind, body, status, error, author_id, sent_at')
    .eq('conversation_id', id).order('sent_at').order('created_at').limit(500), [id])
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const canEdit = can('whatsapp.editar')
  const endRef = useRef<HTMLLIElement>(null)

  // Mensajes nuevos cada 10 s mientras la pestaña está visible
  const reloadConv = conv.reload, reloadMsgs = msgs.reload
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') { reloadMsgs(); reloadConv(); setNow(Date.now()) }
    }, 10_000)
    return () => window.clearInterval(t)
  }, [reloadConv, reloadMsgs])

  // Al abrirla, se marca como leída
  const unread = conv.data?.unread ?? 0
  useEffect(() => {
    if (unread > 0 && canEdit) void mutate((sb) => sb.from('wa_conversations').update({ unread: 0 }).eq('id', id).select('id')).catch(() => undefined)
  }, [unread, canEdit, id])

  const count = msgs.data?.length ?? 0
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [count])

  if (conv.error) return <ErrorState message={conv.error} onRetry={conv.reload} />
  if (!conv.data) return <Skeleton height={48} lines={6} />
  const c = conv.data
  const win = replyWindow(c.last_inbound_at, now)
  const canReply = canEdit && connection === 'conectado' && win.open

  const update = async (patch: Partial<WaConversation>, ok: string) => {
    try {
      const r = await mutate<{ id: string }[]>((sb) => sb.from('wa_conversations').update(patch).eq('id', id).select('id'))
      if (!r?.length) throw new Error('No se guardó: tu usuario no tiene permiso.')
      toast.show(ok, 'success'); conv.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const send = async () => {
    const text = body.trim()
    if (!text) return
    setBusy(true)
    try {
      await waSend(id, text)
      setBody(''); toast.show('Mensaje enviado por WhatsApp', 'success')
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(false); msgs.reload(); conv.reload() }
  }

  return (
    <AdminPage title={waName(c)} description={`${formatWaPhone(c.wa_id)}${c.profile_name && c.profile_name !== waName(c) ? ` · en WhatsApp: ${c.profile_name}` : ''}`}
      actions={<Button to="/admin/whatsapp" variant="ghost" iconLeft={<ArrowLeft size={18} />}>WhatsApp</Button>}>
      <WaConnectionNotice state={connection} />
      <div className="cluster">
        <StatusBadge map={waConversationStatus} value={c.status} />
        <Badge tone={win.open ? 'success' : 'neutral'}>{win.label}</Badge>
        {c.client_id && can('crm.ver') && <Button size="sm" variant="ghost" to={`/admin/clientes/${c.client_id}`}>Ver cliente</Button>}
        {!c.client_id && c.lead_id && can('crm.ver') && <Button size="sm" variant="ghost" to="/admin/solicitudes">Solicitud: {c.leads?.name ?? 'ver'}</Button>}
      </div>

      <div className="adm-grid-2 adm-ticket">
        <section className="adm-panel" aria-labelledby="wa-conv">
          <h2 id="wa-conv">Conversación</h2>
          {msgs.error ? <ErrorState message={msgs.error} onRetry={msgs.reload} /> : !msgs.data ? <Skeleton lines={4} /> : (
            <ol className="adm-chat adm-chat--wa">
              {msgs.data.map((m) => (
                <li key={m.id} className={m.direction === 'entrante' ? 'is-client' : 'is-team'}>
                  <p className="adm-chat__meta">
                    {m.direction === 'entrante' ? waName(c) : m.author_id ? nameOf(m.author_id) : 'Desde el teléfono'} · {when(m.sent_at)}
                    {m.kind !== 'texto' && <> · {waKinds[m.kind] ?? m.kind}</>}
                  </p>
                  {m.body ? <p className="adm-prewrap">{m.body}</p> : <p className="adm-muted">[{waKinds[m.kind] ?? 'Mensaje'}: ábrelo en el teléfono]</p>}
                  {m.direction === 'saliente' && <p className="adm-chat__meta"><StatusIcon status={m.status} />{m.error && <> · {m.error}</>}</p>}
                </li>
              ))}
              {msgs.data.length === 0 && <li className="adm-muted">Sin mensajes todavía.</li>}
              <li ref={endRef} aria-hidden="true" className="adm-chat__end" />
            </ol>
          )}

          {canEdit && (canReply ? (
            <form className="adm-form" onSubmit={(e) => { e.preventDefault(); void send() }}>
              <Textarea label="Responder por WhatsApp" rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4096}
                hint="Sale desde el número del negocio. El cliente lo recibe en su WhatsApp." />
              <div className="cluster">
                <Button type="submit" iconLeft={<Send size={16} />} loading={busy} disabled={!body.trim()}>Enviar</Button>
              </div>
            </form>
          ) : (
            <p className="adm-muted">
              {connection !== 'conectado'
                ? 'Para responder desde aquí hace falta conectar WhatsApp Cloud API. Puedes responder desde la app del teléfono.'
                : 'Pasaron más de 24 horas desde el último mensaje del cliente: WhatsApp solo permite escribirle con una plantilla aprobada por Meta (llegarán en una fase siguiente). Puedes escribirle desde la app del teléfono.'}
            </p>
          ))}
        </section>

        <section className="adm-panel" aria-labelledby="wa-gest">
          <h2 id="wa-gest">Gestión</h2>
          {canEdit ? (
            <div className="adm-form__grid">
              <Select label="Estado" options={[{ value: 'abierta', label: 'Abierta' }, { value: 'cerrada', label: 'Cerrada' }]} value={c.status}
                onChange={(e) => void update({ status: e.target.value }, e.target.value === 'cerrada' ? 'Conversación cerrada' : 'Conversación reabierta')} />
              <Select label="Responsable" placeholder="Sin asignar" options={team.map((m) => ({ value: m.id, label: m.name }))} value={c.assignee_id ?? ''}
                onChange={(e) => void update({ assignee_id: e.target.value || null }, 'Responsable actualizado')}
                hint="Solo administradores, comerciales y soporte atienden WhatsApp." />
            </div>
          ) : <p className="adm-muted">Responsable: {nameOf(c.assignee_id)}</p>}
          <Button variant="whatsapp" href={waLink('', c.wa_id)} external iconLeft={<MessageCircle size={16} />}>Abrir en WhatsApp</Button>
          <p className="adm-muted">
            {c.client_id ? 'Este número coincide con un cliente registrado.' : c.lead_id ? 'Número nuevo: se registró como solicitud. Conviértela en cliente desde Solicitudes.' : 'Número sin cliente ni solicitud.'}
            {' '}Las fotos, audios y documentos se ven en el teléfono; aquí se muestra su texto o pie.
          </p>
        </section>
      </div>
    </AdminPage>
  )
}
