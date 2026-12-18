import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AlertTriangle, Banknote, FilePlus2, Inbox, Receipt, Target, UserPlus } from 'lucide-react'
import { Button, ErrorState, Input, Select, Skeleton } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { BarChart } from '../components/BarChart'
import { useQuery } from '../lib/data'
import { compactDOP, monthLabel, ratio } from '../lib/chart'
import { periodPresets, rangeError, readPeriod, type PeriodPreset } from '../lib/periods'
import { activeProjectStatuses, leadSources, projectStatus, taskPriority } from '../lib/labels'
import { isOverdue, sortTasks } from '../lib/tasks'
import { activityActions, activityEntities, type ActivityLog } from '../lib/activity'
import { useAuth } from '../auth/AuthProvider'
import { isPendingRole } from '../auth/roles'

interface Summary {
  income: number; expenses: number; sales: number
  quotes_sent: number; quotes_accepted: number; quotes_open: number
  new_clients: number; new_leads: number; leads_pending: number
  receivable: number; active_projects: number; late_projects: number
  invoiced?: number; invoices_open?: number; invoices_overdue?: number; invoices_overdue_amount?: number
  tickets_open?: number; tickets_sla_breached?: number; my_tickets_open?: number; maintenance_to_bill?: number; whatsapp_unread?: number; whatsapp_unanswered?: number
  tasks_open?: number; tasks_overdue?: number; my_tasks_open?: number; my_tasks_overdue?: number
  active_subscriptions: number; mrr: number
  pipeline_open: number; pipeline_weighted: number; pipeline_count: number; opps_won: number; opps_lost: number
  followups_overdue: number; followups_today: number
  monthly: { month: string; income: number; expenses: number }[]
}
interface Project { id: string; name: string; status: string; due_date: string | null; clients: { name: string } | null }
interface MyTask { id: string; title: string; priority: string; status: string; due_date: string | null; project_id: string; projects: { name: string } | null }
interface Lead { id: string; name: string; source: string; created_at: string }

const n = (v: unknown) => Number(v ?? 0) || 0

function PeriodPicker() {
  const [params, setParams] = useSearchParams()
  const period = readPeriod(params)
  const [custom, setCustom] = useState({ from: period.from, to: period.to })
  const [error, setError] = useState<string | null>(null)

  const choose = (preset: PeriodPreset) => {
    setError(null)
    if (preset === 'personalizado') setParams({ periodo: preset, desde: custom.from, hasta: custom.to })
    else setParams(preset === 'mes' ? {} : { periodo: preset })
  }
  const applyCustom = () => {
    const e = rangeError(custom.from, custom.to)
    setError(e)
    if (!e) setParams({ periodo: 'personalizado', desde: custom.from, hasta: custom.to })
  }

  return (
    <div className="adm-toolbar adm-period">
      <Select label="Período" className="adm-filter" value={period.preset} options={periodPresets} onChange={(e) => choose(e.target.value as PeriodPreset)} />
      {period.preset === 'personalizado' && (
        <>
          <Input label="Desde" type="date" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} error={error ?? undefined} />
          <Input label="Hasta" type="date" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          <Button variant="outline" onClick={applyCustom}>Aplicar</Button>
        </>
      )}
    </div>
  )
}

export function DashboardPage() {
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : ''
  const [params] = useSearchParams()
  const period = readPeriod(params)
  const today = new Date()
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const summary = useQuery<Summary>((sb) => sb.rpc('dashboard_summary', { p_from: period.from, p_to: period.to }), [period.from, period.to])
  const none = Promise.resolve({ data: [], error: null })
  const showMoney = can('finanzas.ver'), showQuotes = can('cotizaciones.ver'), showProjects = can('proyectos.ver'), showCrm = can('crm.ver'), showSubs = can('suscripciones.ver'), showInvoices = can('facturacion.ver')
  const projects = useQuery<Project[]>((sb) => !showProjects ? none : sb.from('projects').select('id, name, status, due_date, clients(name)').in('status', activeProjectStatuses).order('due_date', { ascending: true, nullsFirst: false }).limit(8), [])
  const showTasks = can('tareas.ver')
  const myTasks = useQuery<MyTask[]>((sb) => !showTasks || !me ? none : sb.from('project_tasks').select('id, title, priority, status, due_date, project_id, projects(name)').eq('assignee_id', me).neq('status', 'completada').limit(50), [me])
  const leads = useQuery<Lead[]>((sb) => !showCrm ? none : sb.from('leads').select('id, name, source, created_at').eq('status', 'nuevo').order('created_at', { ascending: false }).limit(5), [])
  const pendingUsers = useQuery<{ role: string }[]>((sb) => (can('usuarios.ver') ? sb.rpc('admin_list_users') : Promise.resolve({ data: [], error: null })), [])
  const pendingCount = (pendingUsers.data ?? []).filter((u) => isPendingRole(u.role)).length
  const activity = useQuery<ActivityLog[]>((sb) => (can('auditoria.ver')
    ? sb.from('activity_logs').select('*').order('occurred_at', { ascending: false }).limit(6)
    : Promise.resolve({ data: [], error: null })), [])

  const s = summary.data
  const profit = s ? n(s.income) - n(s.expenses) : 0
  const conversion = s ? ratio(n(s.quotes_accepted), n(s.quotes_sent)) : null
  const fromLabel = formatDate(period.from), toLabel = formatDate(period.to)
  const firstYear = s?.monthly[0]?.month.slice(0, 4)
  const multiYear = (s?.monthly ?? []).some((m) => m.month.slice(0, 4) !== firstYear)

  const alerts = s ? [
    pendingCount > 0 && { to: '/admin/usuarios', text: `${pendingCount} ${pendingCount === 1 ? 'cuenta nueva espera tu aprobación' : 'cuentas nuevas esperan tu aprobación'}` },
    showCrm && n(s.followups_overdue) > 0 && { to: '/admin/seguimientos', text: `${s.followups_overdue} ${n(s.followups_overdue) === 1 ? 'seguimiento vencido' : 'seguimientos vencidos'}` },
    showCrm && n(s.followups_today) > 0 && { to: '/admin/seguimientos', text: `${s.followups_today} ${n(s.followups_today) === 1 ? 'seguimiento para hoy' : 'seguimientos para hoy'}` },
    showInvoices && n(s.invoices_overdue) > 0 && { to: '/admin/facturas?estado=vencida', text: `${s.invoices_overdue} ${n(s.invoices_overdue) === 1 ? 'factura vencida' : 'facturas vencidas'} por ${formatDOP(n(s.invoices_overdue_amount))}` },
    can('whatsapp.ver') && n(s.whatsapp_unanswered) > 0 && { to: '/admin/whatsapp?ver=sin_responder', text: `${s.whatsapp_unanswered} ${n(s.whatsapp_unanswered) === 1 ? 'conversación de WhatsApp sin responder' : 'conversaciones de WhatsApp sin responder'}` },
    can('soporte.ver') && n(s.tickets_sla_breached) > 0 && { to: '/admin/soporte', text: `${s.tickets_sla_breached} ${n(s.tickets_sla_breached) === 1 ? 'ticket de soporte con el plazo vencido' : 'tickets de soporte con el plazo vencido'}` },
    can('facturacion.crear') && n(s.maintenance_to_bill) > 0 && { to: '/admin/mantenimiento', text: `${s.maintenance_to_bill} ${n(s.maintenance_to_bill) === 1 ? 'contrato de mantenimiento por facturar' : 'contratos de mantenimiento por facturar'} este mes` },
    showTasks && n(s.my_tasks_overdue) > 0 && { to: '/admin/tareas?de=yo', text: `${s.my_tasks_overdue} ${n(s.my_tasks_overdue) === 1 ? 'tarea tuya vencida' : 'tareas tuyas vencidas'}` },
    showTasks && can('proyectos.administrar') && n(s.tasks_overdue) > n(s.my_tasks_overdue) && { to: '/admin/tareas?de=', text: `${s.tasks_overdue} ${n(s.tasks_overdue) === 1 ? 'tarea vencida' : 'tareas vencidas'} en el equipo` },
    showProjects && n(s.late_projects) > 0 && { to: '/admin/proyectos', text: `${s.late_projects} ${n(s.late_projects) === 1 ? 'proyecto atrasado' : 'proyectos atrasados'}` },
    showCrm && n(s.leads_pending) > 0 && { to: '/admin/solicitudes', text: `${s.leads_pending} ${n(s.leads_pending) === 1 ? 'solicitud sin atender' : 'solicitudes sin atender'}` },
    showQuotes && n(s.quotes_open) > 0 && { to: '/admin/cotizaciones', text: `${s.quotes_open} ${n(s.quotes_open) === 1 ? 'cotización enviada esperando respuesta' : 'cotizaciones enviadas esperando respuesta'}` },
  ].filter(Boolean) as { to: string; text: string }[] : []

  return (
    <AdminPage
      title="Dashboard"
      description={`Del ${fromLabel} al ${toLabel}`}
      actions={
        <div className="adm-quick">
          {can('cotizaciones.crear') && <Button size="sm" variant="outline" to="/admin/cotizaciones" iconLeft={<FilePlus2 size={16} />}>Cotización</Button>}
          {can('crm.crear') && <Button size="sm" variant="outline" to="/admin/embudo" iconLeft={<Target size={16} />}>Oportunidad</Button>}
          {can('facturacion.crear') && <Button size="sm" variant="outline" to="/admin/facturas" iconLeft={<Receipt size={16} />}>Factura</Button>}
          {can('finanzas.crear') && <Button size="sm" variant="outline" to="/admin/finanzas" iconLeft={<Banknote size={16} />}>Movimiento</Button>}
          {can('crm.crear') && <Button size="sm" variant="outline" to="/admin/clientes" iconLeft={<UserPlus size={16} />}>Cliente</Button>}
          {can('crm.ver') && <Button size="sm" variant="ghost" to="/admin/solicitudes" iconLeft={<Inbox size={16} />}>Solicitudes</Button>}
        </div>
      }
    >
      <PeriodPicker />

      {summary.error ? <ErrorState message={summary.error} onRetry={summary.reload} /> : !s ? <Skeleton height={96} lines={2} /> : (
        <>
          {alerts.length > 0 && (
            <ul className="adm-alerts" aria-label="Alertas">
              {alerts.map((a) => <li key={a.to}><AlertTriangle size={16} aria-hidden="true" /><Link to={a.to}>{a.text}</Link></li>)}
            </ul>
          )}

          {showMoney && <section aria-labelledby="d-money">
            <h2 id="d-money" className="adm-section-title">Dinero del período</h2>
            <div className="adm-stats">
              <StatCard label="Ventas" value={formatDOP(n(s.sales))} hint="Cotizaciones aceptadas en el período" tone="accent" />
              <StatCard label="Ingresos cobrados" value={formatDOP(n(s.income))} tone="success" />
              <StatCard label="Gastos" value={formatDOP(n(s.expenses))} tone="danger" />
              <StatCard label="Ganancia estimada" value={<span className={profit < 0 ? 'adm-neg' : undefined}>{formatDOP(profit)}</span>} hint="Cobrado − gastos" />
              {showInvoices && <StatCard label="Facturado" value={formatDOP(n(s.invoiced))} hint="Facturas emitidas en el período" />}
              {showInvoices
                ? <StatCard label="Facturas por cobrar" value={formatDOP(n(s.invoices_open))} hint={`A hoy. Pendiente en proyectos: ${formatDOP(n(s.receivable))}`} tone="warning" />
                : <StatCard label="Por cobrar" value={formatDOP(n(s.receivable))} hint="A hoy. No es ingreso todavía" tone="warning" />}
              {showSubs && <StatCard label="Mantenimiento (MRR)" value={formatDOP(n(s.mrr))} hint={`${s.active_subscriptions} ${n(s.active_subscriptions) === 1 ? 'suscripción activa' : 'suscripciones activas'}`} />}
            </div>
          </section>}

          {showCrm && (
            <section aria-labelledby="d-crm">
              <h2 id="d-crm" className="adm-section-title">Embudo de ventas</h2>
              <div className="adm-stats">
                <StatCard label="Oportunidades abiertas" value={s.pipeline_count} hint={formatDOP(n(s.pipeline_open))} tone="accent" />
                <StatCard label="Valor ponderado" value={formatDOP(n(s.pipeline_weighted))} hint="Valor × probabilidad" />
                <StatCard label="Ganadas en el período" value={s.opps_won} tone="success" />
                <StatCard label="Perdidas en el período" value={s.opps_lost} />
                <StatCard label="Seguimientos vencidos" value={s.followups_overdue} tone={n(s.followups_overdue) > 0 ? 'danger' : undefined} hint={`${s.followups_today} para hoy`} />
              </div>
            </section>
          )}

          <section aria-labelledby="d-sales">
            <h2 id="d-sales" className="adm-section-title">Comercial y operación</h2>
            <div className="adm-stats">
              {showCrm && <StatCard label="Solicitudes nuevas" value={s.new_leads} hint="Llegadas en el período" />}
              {showCrm && <StatCard label="Clientes nuevos" value={s.new_clients} />}
              {showQuotes && <StatCard label="Cotizaciones enviadas" value={s.quotes_sent} />}
              {showQuotes && <StatCard label="Cotizaciones aceptadas" value={s.quotes_accepted} />}
              {showQuotes && <StatCard label="Tasa de conversión" value={conversion == null ? '—' : `${conversion} %`} hint={conversion == null ? 'Sin cotizaciones enviadas' : 'Aceptadas ÷ enviadas'} />}
              {can('soporte.ver') && <StatCard label="Tickets abiertos" value={n(s.tickets_open)} hint={n(s.my_tickets_open) ? `${s.my_tickets_open} asignados a ti` : undefined} tone={n(s.tickets_sla_breached) ? 'danger' : undefined} />}
              {showProjects && <StatCard label="Proyectos activos" value={s.active_projects} hint={n(s.late_projects) > 0 ? `${s.late_projects} ${n(s.late_projects) === 1 ? 'atrasado' : 'atrasados'}` : 'Ninguno atrasado'} tone={n(s.late_projects) > 0 ? 'danger' : undefined} />}
            </div>
          </section>

          {showMoney && <section className="adm-panel" aria-labelledby="d-chart">
            <h2 id="d-chart">Ingresos y gastos por mes</h2>
            {s.monthly.every((m) => n(m.income) === 0 && n(m.expenses) === 0) ? (
              <p className="adm-muted">Todavía no hay movimientos registrados en estos meses. Regístralos en <Link to="/admin/finanzas">Finanzas</Link>.</p>
            ) : (
              <BarChart
                title="Ingresos y gastos por mes"
                series={[{ name: 'Ingresos', color: 'var(--chart-income)' }, { name: 'Gastos', color: 'var(--chart-expense)' }]}
                data={s.monthly.map((m) => ({ label: monthLabel(m.month, multiYear), fullLabel: monthLabel(m.month, true), values: [n(m.income), n(m.expenses)] }))}
                extra={{ name: 'Neto', value: (g) => (g.values[0] ?? 0) - (g.values[1] ?? 0) }}
                format={formatDOP}
                formatAxis={compactDOP}
              />
            )}
          </section>}
        </>
      )}

      <div className="adm-grid-2">
        {showTasks && <section className="adm-panel" aria-labelledby="d-tasks">
          <h2 id="d-tasks">Mis tareas</h2>
          {myTasks.error ? <p className="adm-alert">{myTasks.error}</p> : !myTasks.data ? <Skeleton lines={4} /> : myTasks.data.length === 0 ? <p className="adm-muted">No tienes tareas abiertas.</p> : (
            <ul className="adm-list">
              {sortTasks(myTasks.data, todayISO).slice(0, 8).map((t) => (
                <li key={t.id} className={isOverdue(t, todayISO) ? 'is-overdue' : undefined}>
                  <span><Link to={`/admin/proyectos/${t.project_id}`}>{t.title}</Link> <small className="adm-muted">· {t.projects?.name}</small></span>
                  <span className="cluster">
                    {t.due_date && <small className={isOverdue(t, todayISO) ? 'adm-neg' : 'adm-muted'}>{isOverdue(t, todayISO) ? 'Vencida · ' : ''}{formatDate(t.due_date)}</small>}
                    {['alta', 'urgente'].includes(t.priority) && <StatusBadge map={taskPriority} value={t.priority} />}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p><Link to="/admin/tareas?de=yo">Ver mi tablero</Link></p>
        </section>}
        {showProjects && <section className="adm-panel" aria-labelledby="d-proy">
          <h2 id="d-proy">Proyectos en curso</h2>
          {projects.error ? <p className="adm-alert">{projects.error}</p> : !projects.data ? <Skeleton lines={4} /> : projects.data.length === 0 ? <p className="adm-muted">No hay proyectos en curso.</p> : (
            <ul className="adm-list">
              {projects.data.map((p) => (
                <li key={p.id}>
                  <span><Link to={`/admin/proyectos/${p.id}`}>{p.name}</Link>{p.clients?.name && <small className="adm-muted"> · {p.clients.name}</small>}</span>
                  <span className="cluster">
                    {p.due_date && <small className={p.due_date < todayISO ? 'adm-neg' : 'adm-muted'}>{p.due_date < todayISO ? 'Atrasado · ' : ''}{formatDate(p.due_date)}</small>}
                    <StatusBadge map={projectStatus} value={p.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>}
        {showCrm && <section className="adm-panel" aria-labelledby="d-leads">
          <h2 id="d-leads">Últimas solicitudes sin atender</h2>
          {leads.error ? <p className="adm-alert">{leads.error}</p> : !leads.data ? <Skeleton lines={4} /> : leads.data.length === 0 ? <p className="adm-muted">Sin solicitudes pendientes.</p> : (
            <ul className="adm-list">
              {leads.data.map((l) => <li key={l.id}><span>{l.name} <small className="adm-muted">· {leadSources[l.source] ?? l.source}</small></span><small className="adm-muted">{formatDate(l.created_at.slice(0, 10))}</small></li>)}
            </ul>
          )}
          <p><Link to="/admin/solicitudes">Ver todas las solicitudes →</Link></p>
        </section>}
      </div>

      {can('auditoria.ver') && activity.data && activity.data.length > 0 && (
        <section className="adm-panel" aria-labelledby="d-act">
          <h2 id="d-act">Actividad reciente</h2>
          <ul className="adm-list">
            {activity.data.map((a) => (
              <li key={a.id}>
                <span>{activityActions[a.action] ?? a.action} · {activityEntities[a.entity] ?? a.entity}</span>
                <small className="adm-muted">{new Date(a.occurred_at).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short' })}</small>
              </li>
            ))}
          </ul>
          <p><Link to="/admin/actividad">Ver toda la actividad →</Link></p>
        </section>
      )}
    </AdminPage>
  )
}
