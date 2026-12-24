import { Link } from 'react-router'
import { ExternalLink, FileText, FolderKanban, LifeBuoy, Plus, Receipt, ShieldCheck, Sparkles } from 'lucide-react'
import { useAiStatus } from '@/features/ai/useAiStatus'
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { StatCard, StatusBadge } from '@/features/admin/components/AdminPage'
import { useQuery } from '@/features/admin/lib/data'
import { invoiceCode } from '@/features/admin/lib/invoices'
import { quoteCode } from '@/features/admin/components/QuoteDocument'
import { invoicePaymentStatus, maintenancePlanLabels, maintenanceStatus, projectStatus, quotationStatus, ticketCategories, ticketStatus } from '@/features/admin/lib/labels'
import { ticketCode } from '@/features/admin/pages/SupportPage'
import type { PortalOverview } from './types'

/** Estados de cotización que el cliente todavía puede responder */
const answerable = ['enviada', 'vista']

export function PortalHome() {
  const ov = useQuery<PortalOverview>((sb) => sb.rpc('portal_overview'), [])
  const ai = useAiStatus()
  if (ov.error) return <ErrorState message={ov.error} onRetry={ov.reload} />
  if (!ov.data) return <Skeleton height={80} lines={4} />
  const d = ov.data
  const overdue = d.invoices.filter((i) => i.payment_status === 'vencida')
  const pendingQuotes = d.quotations.filter((q) => answerable.includes(q.status))
  const activeProjects = d.projects.filter((p) => !['completado', 'entregado'].includes(p.status))

  return (
    <div className="stack ptl-stack">
      <header>
        <h1>Hola, {d.client.business_name || d.client.name}</h1>
        <p className="adm-muted">Aquí ves el estado de tus proyectos, tus cotizaciones y tus facturas.</p>
      </header>

      <div className="adm-stats">
        <StatCard label="Saldo pendiente" value={formatDOP(Number(d.balance))} tone={Number(d.balance) > 0 ? 'warning' : 'success'}
          hint={overdue.length ? `${overdue.length} ${overdue.length === 1 ? 'factura vencida' : 'facturas vencidas'}` : Number(d.balance) > 0 ? 'Al día' : 'Sin pagos pendientes'} />
        <StatCard label="Proyectos en curso" value={activeProjects.length} />
        <StatCard label="Cotizaciones por responder" value={pendingQuotes.length} tone={pendingQuotes.length ? 'accent' : undefined} />
      </div>

      <section className="adm-panel" aria-labelledby="ptl-proj">
        <h2 id="ptl-proj"><FolderKanban size={18} aria-hidden="true" /> Tus proyectos</h2>
        {d.projects.length === 0 ? <p className="adm-muted">Todavía no hay proyectos.</p> : (
          <ul className="ptl-cards">
            {d.projects.map((p) => (
              <li key={p.id} className="ptl-card">
                <Link to={`/portal/proyectos/${p.id}`} className="ptl-card__title">{p.name}</Link>
                <StatusBadge map={projectStatus} value={p.status} />
                {p.percent != null && (
                  <div className="adm-progress" aria-label={`Avance ${p.percent} %`}>
                    <span className="adm-bar adm-bar--ok" aria-hidden="true"><span style={{ width: `${p.percent}%` }} /></span>
                    <small>{p.percent} % completado</small>
                  </div>
                )}
                <p className="adm-muted">{p.due_date ? `Entrega estimada: ${formatDate(p.due_date)}` : 'Fecha de entrega por definir'}</p>
                {p.site_url && <a href={p.site_url} target="_blank" rel="noopener noreferrer">Ver sitio <ExternalLink size={14} aria-hidden="true" /></a>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="ptl-inv">
          <h2 id="ptl-inv"><Receipt size={18} aria-hidden="true" /> Facturas</h2>
          {d.invoices.length === 0 ? <EmptyState title="Sin facturas" /> : (
            <ul className="adm-list">
              {d.invoices.map((i) => (
                <li key={i.id} className={i.payment_status === 'vencida' ? 'is-overdue' : undefined}>
                  <span><Link to={`/portal/facturas/${i.id}`}>{invoiceCode(i.number)}</Link> <small className="adm-muted">{i.title}</small><br />
                    <StatusBadge map={invoicePaymentStatus} value={i.payment_status} /> <small className="adm-muted">Vence {formatDate(i.due_date)}</small></span>
                  <span className="ptl-amount">
                    <strong>{formatDOP(Number(i.balance > 0 ? i.balance : i.total))}</strong>
                    <small className="adm-muted">{Number(i.balance) > 0 ? 'por pagar' : 'pagada'}</small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="adm-panel" aria-labelledby="ptl-quo">
          <h2 id="ptl-quo"><FileText size={18} aria-hidden="true" /> Cotizaciones</h2>
          {d.quotations.length === 0 ? <EmptyState title="Sin cotizaciones" /> : (
            <ul className="adm-list">
              {d.quotations.map((q) => (
                <li key={q.id}>
                  <span><a href={`/cotizacion/${q.token}`}>{quoteCode(q.number)}</a> <small className="adm-muted">{q.title}</small><br />
                    <StatusBadge map={quotationStatus} value={q.status} />
                    {answerable.includes(q.status) && <small className="adm-muted"> Válida hasta {formatDate(q.valid_until)}</small>}</span>
                  <span className="ptl-amount">
                    <strong>{formatDOP(Number(q.total))}</strong>
                    {answerable.includes(q.status) && <a href={`/cotizacion/${q.token}`} className="ptl-cta">Ver y responder</a>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="adm-panel" aria-labelledby="ptl-sop">
        <h2 id="ptl-sop"><LifeBuoy size={18} aria-hidden="true" /> Soporte</h2>
        <p className="adm-muted">¿Algo no funciona o necesitas un cambio? Escríbenos aquí y te respondemos en esta misma página.</p>
        {(d.tickets ?? []).length > 0 && (
          <ul className="adm-list">
            {(d.tickets ?? []).slice(0, 8).map((t) => (
              <li key={t.id}>
                <span><Link to={`/portal/soporte/${t.id}`}>{ticketCode(t.number)}</Link> {t.subject}<br /><small className="adm-muted">{ticketCategories[t.category]} · {formatDate(t.updated_at.slice(0, 10))}</small></span>
                <StatusBadge map={ticketStatus} value={t.status} />
              </li>
            ))}
          </ul>
        )}
        <div className="cluster">
          <Button to="/portal/soporte/nuevo" iconLeft={<Plus size={16} />}>Nueva solicitud</Button>
          {ai?.configured && ai.agents.soporte && <Button to="/portal/asistente" variant="outline" iconLeft={<Sparkles size={16} />}>Preguntar al asistente</Button>}
        </div>
      </section>

      {d.subscriptions.length > 0 && (
        <section className="adm-panel" aria-labelledby="ptl-sub">
          <h2 id="ptl-sub"><ShieldCheck size={18} aria-hidden="true" /> Mantenimiento</h2>
          <ul className="adm-list">
            {d.subscriptions.map((s, n) => (
              <li key={n}>
                <span>Plan {maintenancePlanLabels[s.plan] ?? s.plan} <StatusBadge map={maintenanceStatus} value={s.status} /><br /><small className="adm-muted">Se factura el día {s.billing_day} de cada mes</small></span>
                <strong>{formatDOP(Number(s.monthly_fee))}/mes</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
