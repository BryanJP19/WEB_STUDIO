import { Link } from 'react-router'
import { ErrorState, Skeleton } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { useQuery } from '../lib/data'
import { inRange, monthBounds, pendingOf, totals, type Tx } from '../lib/finance'
import { activeProjectStatuses, leadSources, projectStatus } from '../lib/labels'

interface Project { id: string; name: string; status: string; due_date: string | null; clients: { name: string } | null }
interface Lead { id: string; name: string; source: string; created_at: string; status: string }
interface Balance { agreed_amount: number; paid: number; expenses: number; status: string }

export function DashboardPage() {
  const projects = useQuery<Project[]>((sb) => sb.from('projects').select('id, name, status, due_date, clients(name)').in('status', activeProjectStatuses).order('due_date', { ascending: true, nullsFirst: false }), [])
  const leads = useQuery<Lead[]>((sb) => sb.from('leads').select('id, name, source, created_at, status').eq('status', 'nuevo').order('created_at', { ascending: false }).limit(5), [])
  const month = monthBounds()
  const txs = useQuery<Tx[]>((sb) => sb.from('transactions').select('type, amount, date').gte('date', month.from).lte('date', month.to), [month.from])
  const balances = useQuery<Balance[]>((sb) => sb.from('project_balances').select('agreed_amount, paid, expenses, status'), [])
  const quotes = useQuery<{ id: string }[]>((sb) => sb.from('quotations').select('id').eq('status', 'enviada').gte('valid_until', toISODate(new Date())), [])
  const maint = useQuery<{ monthly_fee: number }[]>((sb) => sb.from('maintenance_contracts').select('monthly_fee').eq('status', 'activo'), [])

  const error = projects.error ?? leads.error ?? txs.error
  if (error) return <ErrorState message={error} onRetry={() => { projects.reload(); leads.reload(); txs.reload() }} />

  const m = totals(inRange(txs.data ?? [], month.from, month.to))
  const pending = (balances.data ?? []).filter((b) => b.status !== 'cancelado').reduce((s, b) => s + pendingOf(b), 0)
  const mrr = (maint.data ?? []).reduce((s, c) => s + Number(c.monthly_fee), 0)
  const today = toISODate(new Date())

  return (
    <AdminPage title="Dashboard" description={`Resumen de ${new Date().toLocaleDateString('es-DO', { month: 'long', year: 'numeric' })}`}>
      <div className="adm-stats">
        <StatCard label="Ingresos del mes" value={txs.data ? formatDOP(m.income) : '…'} tone="success" />
        <StatCard label="Gastos del mes" value={txs.data ? formatDOP(m.expenses) : '…'} tone="danger" />
        <StatCard label="Pendiente por cobrar" value={balances.data ? formatDOP(pending) : '…'} hint="No es ingreso todavía" tone="warning" />
        <StatCard label="Mantenimiento mensual" value={maint.data ? formatDOP(mrr) : '…'} hint={`${maint.data?.length ?? 0} contratos activos`} />
        <StatCard label="Proyectos en curso" value={projects.data?.length ?? '…'} />
        <StatCard label="Solicitudes nuevas" value={leads.data?.length ?? '…'} tone="accent" />
        <StatCard label="Cotizaciones enviadas vigentes" value={quotes.data?.length ?? '…'} />
      </div>
      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="d-proy">
          <h2 id="d-proy">Proyectos en curso</h2>
          {!projects.data ? <Skeleton lines={4} /> : projects.data.length === 0 ? <p className="adm-muted">No hay proyectos en curso.</p> : (
            <ul className="adm-list">
              {projects.data.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <span><Link to={`/admin/proyectos/${p.id}`}>{p.name}</Link> <small className="adm-muted">· {p.clients?.name}</small></span>
                  <span className="cluster">
                    {p.due_date && <small className={p.due_date < today ? 'adm-neg' : 'adm-muted'}>{p.due_date < today ? 'Atrasado · ' : ''}{formatDate(p.due_date)}</small>}
                    <StatusBadge map={projectStatus} value={p.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="adm-panel" aria-labelledby="d-leads">
          <h2 id="d-leads">Últimas solicitudes nuevas</h2>
          {!leads.data ? <Skeleton lines={4} /> : leads.data.length === 0 ? <p className="adm-muted">Sin solicitudes pendientes.</p> : (
            <ul className="adm-list">
              {leads.data.map((l) => <li key={l.id}><span>{l.name} <small className="adm-muted">· {leadSources[l.source] ?? l.source}</small></span><small className="adm-muted">{formatDate(l.created_at.slice(0, 10))}</small></li>)}
            </ul>
          )}
          <p><Link to="/admin/solicitudes">Ver todas las solicitudes →</Link></p>
        </section>
      </div>
    </AdminPage>
  )
}
