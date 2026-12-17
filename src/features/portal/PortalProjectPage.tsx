import { Link, useParams } from 'react-router'
import { ArrowLeft, ExternalLink, MessageCircle } from 'lucide-react'
import { Button, ErrorState, Skeleton } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { site } from '@/config/site'
import { waLink } from '@/services/whatsapp'
import { StatCard, StatusBadge } from '@/features/admin/components/AdminPage'
import { useQuery } from '@/features/admin/lib/data'
import { invoiceCode } from '@/features/admin/lib/invoices'
import { invoicePaymentStatus, projectStatus } from '@/features/admin/lib/labels'

interface PortalProjectDetail {
  id: string; name: string; status: string; start_date: string | null; due_date: string | null; site_url: string | null
  progress: { percent: number | null; tasks_total: number; tasks_done: number } | null
  timeline: { kind: string; description: string; created_at: string }[]
  invoices: { id: string; number: number; title: string; total: number; balance: number; payment_status: string }[]
}

/** «Estado: en_diseno → en_desarrollo» → «Pasó a En desarrollo» */
function milestone(kind: string, text: string) {
  if (kind !== 'estado') return text
  const to = text.split('→').pop()?.trim() ?? ''
  return `Pasó a «${projectStatus[to]?.label ?? to}»`
}

export function PortalProjectPage() {
  const { id = '' } = useParams()
  const q = useQuery<PortalProjectDetail>((sb) => sb.rpc('portal_project', { p_id: id }), [id])
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />
  if (!q.data) return <Skeleton height={80} lines={4} />
  const p = q.data
  const pr = p.progress
  return (
    <div className="stack ptl-stack">
      <Button to="/portal" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} />}>Volver</Button>
      <header>
        <h1>{p.name}</h1>
        <div className="cluster"><StatusBadge map={projectStatus} value={p.status} />{p.site_url && <a href={p.site_url} target="_blank" rel="noopener noreferrer">Ver sitio <ExternalLink size={14} aria-hidden="true" /></a>}</div>
      </header>
      <div className="adm-stats">
        <StatCard label="Avance" value={pr?.percent == null ? '—' : `${pr.percent} %`} hint={pr && pr.tasks_total ? `${pr.tasks_done} de ${pr.tasks_total} tareas completadas` : 'Aún sin tareas planificadas'} tone={pr?.percent === 100 ? 'success' : 'accent'} />
        <StatCard label="Inicio" value={p.start_date ? formatDate(p.start_date) : '—'} />
        <StatCard label="Entrega estimada" value={p.due_date ? formatDate(p.due_date) : 'Por definir'} />
      </div>
      {pr?.percent != null && <div className="adm-bar adm-bar--ok ptl-bigbar" role="progressbar" aria-valuenow={pr.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del proyecto"><span style={{ width: `${pr.percent}%` }} /></div>}

      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="ptl-hitos">
          <h2 id="ptl-hitos">Hitos</h2>
          {p.timeline.length === 0 ? <p className="adm-muted">Todavía no hay hitos registrados.</p> : (
            <ol className="adm-timeline">
              {p.timeline.map((t, n) => (
                <li key={n}><span className="adm-muted">{new Date(t.created_at).toLocaleDateString('es-DO', { dateStyle: 'medium' })}{t.kind === 'entrega' ? ' · Entrega' : ''}</span><p className="adm-prewrap">{milestone(t.kind, t.description)}</p></li>
              ))}
            </ol>
          )}
        </section>
        <section className="adm-panel" aria-labelledby="ptl-pinv">
          <h2 id="ptl-pinv">Facturas del proyecto</h2>
          {p.invoices.length === 0 ? <p className="adm-muted">Sin facturas.</p> : (
            <ul className="adm-list">
              {p.invoices.map((i) => (
                <li key={i.id}>
                  <span><Link to={`/portal/facturas/${i.id}`}>{invoiceCode(i.number)}</Link> <small className="adm-muted">{i.title}</small> <StatusBadge map={invoicePaymentStatus} value={i.payment_status} /></span>
                  <strong>{formatDOP(Number(i.total))}</strong>
                </li>
              ))}
            </ul>
          )}
          <Button variant="whatsapp" href={waLink(`Hola, tengo una consulta sobre el proyecto «${p.name}».`, site.whatsapp)} external iconLeft={<MessageCircle size={16} />}>Consultar por WhatsApp</Button>
        </section>
      </div>
    </div>
  )
}
