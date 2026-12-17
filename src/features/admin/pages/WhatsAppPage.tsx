import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, EmptyState, ErrorState, Select, Skeleton } from '@/components/ui'
import { AdminPage, StatCard } from '../components/AdminPage'
import { useQuery } from '../lib/data'
import { formatWaPhone, isUnanswered, replyWindow, sortConversations } from '../lib/whatsapp'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { WaConnectionNotice, useWaConnection } from './WhatsAppConnection'

export interface WaConversation {
  id: string; wa_id: string; profile_name: string | null; client_id: string | null; lead_id: string | null
  assignee_id: string | null; status: string; unread: number; last_message_at: string | null
  last_inbound_at: string | null; last_outbound_at: string | null; last_preview: string | null
  clients: { name: string } | null; leads: { name: string; status: string } | null
}

export const waName = (c: Pick<WaConversation, 'clients' | 'leads' | 'profile_name' | 'wa_id'>) =>
  c.clients?.name ?? c.leads?.name ?? c.profile_name ?? formatWaPhone(c.wa_id)

const views = [
  { value: 'abiertas', label: 'Abiertas' },
  { value: 'sin_responder', label: 'Sin responder' },
  { value: 'sin_leer', label: 'Sin leer' },
  { value: 'mias', label: 'Asignadas a mí' },
  { value: 'cerradas', label: 'Cerradas' },
  { value: 'todas', label: 'Todas' },
]

const ago = (iso: string | null, now: number) => {
  if (!iso) return ''
  const t = new Date(iso)
  return now - t.getTime() < 20 * 3600_000
    ? t.toLocaleTimeString('es-DO', { timeStyle: 'short' })
    : t.toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })
}

export function WhatsAppPage() {
  const { state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : ''
  const [params, setParams] = useSearchParams()
  const view = params.get('ver') ?? 'abiertas'
  const { nameOf } = useTeam()
  const connection = useWaConnection()
  const list = useQuery<WaConversation[]>((sb) => sb.from('wa_conversations').select('*, clients(name), leads(name, status)')
    .order('last_message_at', { ascending: false, nullsFirst: false }).limit(1000), [])
  const [now, setNow] = useState(() => Date.now())

  // Mensajes nuevos: se consulta cada 20 s mientras la pestaña está visible
  const { reload } = list
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') { reload(); setNow(Date.now()) } }, 20_000)
    return () => window.clearInterval(t)
  }, [reload])

  const all = useMemo(() => list.data ?? [], [list.data])
  const open = all.filter((c) => c.status === 'abierta')
  const rows = useMemo(() => sortConversations(all.filter((c) => {
    switch (view) {
      case 'sin_responder': return c.status === 'abierta' && isUnanswered(c)
      case 'sin_leer': return c.unread > 0
      case 'mias': return c.assignee_id === me && c.status === 'abierta'
      case 'cerradas': return c.status === 'cerrada'
      case 'todas': return true
      default: return c.status === 'abierta'
    }
  })), [all, view, me])

  return (
    <AdminPage title="WhatsApp" description="Conversaciones con clientes por el WhatsApp del negocio. Un número nuevo crea una solicitud sola.">
      <WaConnectionNotice state={connection} />
      <div className="adm-toolbar">
        <Select label="Ver" className="adm-filter" options={views} value={view}
          onChange={(e) => { const next = new URLSearchParams(params); if (e.target.value === 'abiertas') next.delete('ver'); else next.set('ver', e.target.value); setParams(next, { replace: true }) }} />
      </div>
      <div className="adm-stats">
        <StatCard label="Abiertas" value={open.length} />
        <StatCard label="Sin responder" value={open.filter(isUnanswered).length} tone={open.some(isUnanswered) ? 'warning' : undefined} hint="El cliente escribió último" />
        <StatCard label="Sin leer" value={all.filter((c) => c.unread > 0).length} tone={all.some((c) => c.unread > 0) ? 'accent' : undefined} />
        <StatCard label="Sin asignar" value={open.filter((c) => !c.assignee_id).length} />
      </div>

      {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data ? <Skeleton height={56} lines={5} /> : rows.length === 0 ? (
        <EmptyState title={all.length ? 'Nada en esta vista' : 'Sin conversaciones todavía'}
          description={all.length ? undefined : 'Cuando WhatsApp Cloud API esté conectado, cada mensaje que llegue al número del negocio aparecerá aquí.'} />
      ) : (
        <ul className="adm-walist" aria-label="Conversaciones">
          {rows.map((c) => {
            const w = replyWindow(c.last_inbound_at, now)
            return (
              <li key={c.id} className={c.unread > 0 ? 'is-unread' : undefined}>
                <Link to={`/admin/whatsapp/${c.id}`}>
                  <span className="adm-walist__top">
                    <strong>{waName(c)}</strong>
                    <small className="adm-muted">{ago(c.last_message_at, now)}</small>
                  </span>
                  <span className="adm-walist__preview">{c.last_preview ?? '—'}</span>
                  <span className="cluster adm-walist__tags">
                    {c.unread > 0 && <Badge tone="accent">{c.unread} sin leer</Badge>}
                    {c.status === 'abierta' && isUnanswered(c) && <Badge tone={w.open ? 'warning' : 'danger'}>{w.open ? 'Sin responder' : 'Sin responder · ventana cerrada'}</Badge>}
                    {c.status === 'cerrada' && <Badge tone="neutral">Cerrada</Badge>}
                    {c.clients ? <Badge tone="success">Cliente</Badge> : c.leads ? <Badge tone="info">Solicitud</Badge> : null}
                    <small className="adm-muted">{formatWaPhone(c.wa_id)} · {c.assignee_id ? nameOf(c.assignee_id) : 'Sin asignar'}</small>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </AdminPage>
  )
}
