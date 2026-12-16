import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, Plus, Search, Trophy, XCircle } from 'lucide-react'
import { Button, ErrorState, Modal, Skeleton, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard } from '../components/AdminPage'
import { LostReasonForm, OpportunityForm, type OpportunityRow } from '../components/OpportunityForm'
import { mutate, useQuery } from '../lib/data'
import { lostReasons, neighbourStage, pipelineTotals, stages, type Stage } from '../lib/crm'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'

const CLOSED_DAYS = 90

/** Embudo de ventas: oportunidades por etapa. Mover con los botones (accesible y táctil). */
export function PipelinePage() {
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : null
  const { team, nameOf } = useTeam()
  const [since] = useState(() => toISODate(new Date(Date.now() - CLOSED_DAYS * 86_400_000)))
  const opps = useQuery<OpportunityRow[]>((sb) => sb.from('opportunities')
    .select('*, clients(name), leads(name)')
    .or(`stage.not.in.(ganada,perdida),closed_at.gte.${since}`)
    .order('updated_at', { ascending: false }).limit(500), [since])
  const [q, setQ] = useState('')
  const [mine, setMine] = useState(false)
  const [editing, setEditing] = useState<OpportunityRow | 'new' | null>(null)
  const [losing, setLosing] = useState<OpportunityRow | null>(null)
  const canEdit = can('crm.editar')

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (opps.data ?? []).filter((o) =>
      (!mine || o.owner_id === me) &&
      (!needle || [o.title, o.clients?.name, o.leads?.name].some((t) => (t ?? '').toLowerCase().includes(needle))))
  }, [opps.data, q, mine, me])
  const totals = pipelineTotals(rows)
  const today = toISODate(new Date())

  const save = async (values: Record<string, unknown>) => {
    try {
      const saved = editing === 'new'
        ? await mutate<unknown[]>((sb) => sb.from('opportunities').insert(values).select('id'))
        : await mutate<unknown[]>((sb) => sb.from('opportunities').update(values).eq('id', (editing as OpportunityRow).id).select('id'))
      if (!saved?.length) throw new Error('No se guardó: revisa tus permisos.')
      toast.show('Oportunidad guardada', 'success'); setEditing(null); opps.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const move = async (o: OpportunityRow, stage: Stage, lost_reason?: string) => {
    try {
      const saved = await mutate<unknown[]>((sb) => sb.from('opportunities').update({ stage, ...(lost_reason ? { lost_reason } : {}) }).eq('id', o.id).select('id'))
      if (!saved?.length) throw new Error('No se guardó: revisa tus permisos.')
      toast.show(`«${o.title}» → ${stages.find((s) => s.id === stage)?.label}`, 'success')
      setLosing(null); opps.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Embudo de ventas" description={`Oportunidades abiertas y las cerradas en los últimos ${CLOSED_DAYS} días.`}
      actions={can('crm.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setEditing('new')}>Nueva oportunidad</Button> : undefined}>
      <div className="adm-stats">
        <StatCard label="Oportunidades abiertas" value={totals.count} />
        <StatCard label="Valor del embudo" value={formatDOP(totals.value)} tone="accent" />
        <StatCard label="Valor ponderado" value={formatDOP(totals.weighted)} hint="Valor × probabilidad de cierre" />
      </div>

      <div className="adm-toolbar">
        <label className="adm-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Buscar oportunidad</span>
          <input type="search" placeholder="Buscar por título o cliente…" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} />
        </label>
        <label className="adm-check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Solo mías</label>
      </div>

      {opps.error ? <ErrorState message={opps.error} onRetry={opps.reload} /> : !opps.data ? <Skeleton height={120} lines={2} /> : (
        <div className="adm-kanban" role="list" aria-label="Etapas del embudo">
          {stages.map((st) => {
            const col = rows.filter((o) => o.stage === st.id)
            const sum = col.reduce((s, o) => s + Number(o.value || 0), 0)
            return (
              <section key={st.id} className={`adm-kanban__col is-${st.id}`} role="listitem" aria-labelledby={`k-${st.id}`}>
                <header>
                  <h2 id={`k-${st.id}`}>{st.label} <span className="adm-muted">{col.length}</span></h2>
                  <small className="adm-muted">{formatDOP(sum)}</small>
                </header>
                {col.length === 0 ? <p className="adm-kanban__empty">Sin oportunidades</p> : (
                  <ul>
                    {col.map((o) => {
                      const prev = neighbourStage(o.stage, -1), next = neighbourStage(o.stage, 1)
                      const party = o.clients?.name ?? o.leads?.name ?? '—'
                      const late = st.open && o.expected_close && o.expected_close < today
                      return (
                        <li key={o.id} className="adm-card">
                          <button type="button" className="adm-card__title" onClick={() => canEdit && setEditing(o)} disabled={!canEdit}>{o.title}</button>
                          <p className="adm-muted">
                            {o.client_id ? <Link to={`/admin/clientes/${o.client_id}`}>{party}</Link> : party}
                            {' · '}{nameOf(o.owner_id)}
                          </p>
                          <p className="adm-card__meta">
                            <strong>{formatDOP(Number(o.value))}</strong>
                            {st.open && <span className="adm-muted">{o.probability}%</span>}
                            {o.expected_close && st.open && <span className={late ? 'adm-neg' : 'adm-muted'}>{late ? 'Vencida · ' : ''}{formatDate(o.expected_close)}</span>}
                            {!st.open && o.closed_at && <span className="adm-muted">{formatDate(o.closed_at.slice(0, 10))}</span>}
                          </p>
                          {o.stage === 'perdida' && o.lost_reason && <p className="adm-card__reason">{o.lost_reason}</p>}
                          {canEdit && (
                            <div className="adm-card__actions">
                              {st.open ? (
                                <>
                                  <button type="button" className="icon-btn" disabled={!prev} onClick={() => prev && void move(o, prev)} aria-label={`Mover «${o.title}» a la etapa anterior`}><ChevronLeft size={16} /></button>
                                  <button type="button" className="icon-btn" disabled={!next} onClick={() => next && void move(o, next)} aria-label={`Mover «${o.title}» a la etapa siguiente`}><ChevronRight size={16} /></button>
                                  <button type="button" className="icon-btn adm-card__won" onClick={() => void move(o, 'ganada')} aria-label={`Marcar «${o.title}» como ganada`} title="Ganada"><Trophy size={16} /></button>
                                  <button type="button" className="icon-btn adm-card__lost" onClick={() => setLosing(o)} aria-label={`Marcar «${o.title}» como perdida`} title="Perdida"><XCircle size={16} /></button>
                                </>
                              ) : (
                                <Button size="sm" variant="ghost" onClick={() => void move(o, 'negociacion')}>Reabrir</Button>
                              )}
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

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nueva oportunidad' : 'Editar oportunidad'} size="lg">
        {editing !== null && <OpportunityForm initial={editing === 'new' ? { owner_id: me } : editing} team={team} onSubmit={save} onCancel={() => setEditing(null)} />}
      </Modal>
      <Modal open={losing !== null} onClose={() => setLosing(null)} title="¿Por qué se perdió?" description={losing?.title} size="sm">
        {losing && <LostReasonForm reasons={lostReasons} onSubmit={(r) => move(losing, 'perdida', r)} onCancel={() => setLosing(null)} />}
      </Modal>
    </AdminPage>
  )
}
