import { useState } from 'react'
import { Link } from 'react-router'
import { Check } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton, useToast } from '@/components/ui'
import { AdminPage } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { activityKinds, followUpGroups, groupFollowUps } from '../lib/crm'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'

interface FollowUp {
  id: string; kind: string; subject: string; notes: string | null; due_at: string | null; done_at: string | null; owner_id: string | null
  client_id: string | null; lead_id: string | null; opportunity_id: string | null
  clients: { name: string } | null; leads: { name: string } | null; opportunities: { title: string; client_id: string | null } | null
}

const when = (iso: string) => new Date(iso).toLocaleString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Seguimientos pendientes de todo el CRM, agrupados por urgencia */
export function FollowUpsPage() {
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : null
  const { nameOf } = useTeam()
  const [mine, setMine] = useState(true)
  const list = useQuery<FollowUp[]>((sb) => sb.from('activities')
    .select('id, kind, subject, notes, due_at, done_at, owner_id, client_id, lead_id, opportunity_id, clients(name), leads(name), opportunities(title, client_id)')
    .is('done_at', null).not('due_at', 'is', null).order('due_at').limit(500), [])
  const rows = (list.data ?? []).filter((a) => !mine || a.owner_id === me)
  const groups = groupFollowUps(rows)

  const done = async (a: FollowUp) => {
    try {
      const saved = await mutate<unknown[]>((sb) => sb.from('activities').update({ done_at: new Date().toISOString() }).eq('id', a.id).select('id'))
      if (!saved?.length) throw new Error('No se guardó: revisa tus permisos.')
      toast.show(`Hecho: ${a.subject}`, 'success'); list.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const target = (a: FollowUp) => {
    const clientId = a.client_id ?? a.opportunities?.client_id
    const label = a.clients?.name ?? a.opportunities?.title ?? a.leads?.name ?? '—'
    return clientId ? <Link to={`/admin/clientes/${clientId}`}>{label}</Link> : a.lead_id ? <Link to="/admin/solicitudes">{label}</Link> : label
  }

  return (
    <AdminPage title="Seguimientos" description="Llamadas, mensajes y tareas programadas con clientes y prospectos. Se crean desde la ficha de cada cliente.">
      <div className="adm-toolbar">
        <label className="adm-check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Solo los míos</label>
        {list.data && <span className="adm-muted">{rows.length} pendientes</span>}
      </div>
      {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data ? <Skeleton height={44} lines={4} /> : rows.length === 0 ? (
        <EmptyState title="Nada pendiente" description={mine ? 'No tienes seguimientos programados. Prográmalos desde la ficha de un cliente.' : 'No hay seguimientos programados.'} />
      ) : followUpGroups.filter((g) => groups[g.id].length > 0).map((g) => (
        <section key={g.id} className="adm-panel" aria-labelledby={`f-${g.id}`}>
          <h2 id={`f-${g.id}`}>{g.label} <Badge tone={g.id === 'vencidos' ? 'danger' : g.id === 'hoy' ? 'warning' : 'neutral'}>{groups[g.id].length}</Badge></h2>
          <ul className="adm-list">
            {groups[g.id].map((a) => (
              <li key={a.id}>
                <span>
                  <strong>{a.subject}</strong> <small className="adm-muted">· {activityKinds[a.kind]} · {target(a)}</small>
                  <br /><small className={g.id === 'vencidos' ? 'adm-neg' : 'adm-muted'}>{when(a.due_at!)}{!mine && ` · ${nameOf(a.owner_id)}`}</small>
                  {a.notes && <><br /><small className="adm-muted adm-prewrap">{a.notes}</small></>}
                </span>
                {can('crm.editar') && <Button size="sm" variant="outline" iconLeft={<Check size={14} />} onClick={() => void done(a)}>Hecho</Button>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </AdminPage>
  )
}
