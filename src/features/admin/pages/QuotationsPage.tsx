import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Plus } from 'lucide-react'
import { Button, EmptyState, ErrorState, Modal, Select, Skeleton, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatusBadge } from '../components/AdminPage'
import { RecordForm } from '../components/RecordForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { openQuotationStatuses, quotationStatus, toOptions } from '../lib/labels'
import { useAuth } from '../auth/AuthProvider'

interface Quote { id: string; number: number; title: string; status: string; issue_date: string; valid_until: string; project_id: string | null; clients: { name: string } | null }
interface Total { quotation_id: string; total: number }

import { quoteCode } from '../components/QuoteDocument'
export { quoteCode }

export function QuotationsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const projectFilter = params.get('proyecto')
  const [status, setStatus] = useState('')
  const [creating, setCreating] = useState(false)
  const { can } = useAuth()
  const quotes = useQuery<Quote[]>((sb) => sb.from('quotations').select('id, number, title, status, issue_date, valid_until, project_id, clients(name)').order('number', { ascending: false }).limit(500), [])
  const totals = useQuery<Total[]>((sb) => sb.from('quotation_totals').select('quotation_id, total'), [])
  const settings = useQuery<{ quote_validity_days: number; quote_terms: string | null; itbis_rate: number; deposit_percent: number }>((sb) => sb.from('settings').select('quote_validity_days, quote_terms, itbis_rate, deposit_percent').eq('id', 1).maybeSingle(), [])
  const totalOf = useMemo(() => new Map((totals.data ?? []).map((t) => [t.quotation_id, Number(t.total)])), [totals.data])
  const today = toISODate(new Date())
  const rows = (quotes.data ?? []).filter((q) => (!status || q.status === status) && (!projectFilter || q.project_id === projectFilter))

  const create = async (v: Record<string, string | boolean>) => {
    const days = settings.data?.quote_validity_days ?? 15
    const valid = new Date(); valid.setDate(valid.getDate() + days)
    try {
      const row = await mutate<{ id: string }>((sb) => sb.from('quotations').insert({
        ...cleanValues(v), issue_date: today, valid_until: toISODate(valid), terms: settings.data?.quote_terms ?? null,
        tax_rate: settings.data?.itbis_rate ?? 18, deposit_percent: settings.data?.deposit_percent ?? 50,
      }).select('id').single())
      if (row) navigate(`/admin/cotizaciones/${row.id}`)
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Cotizaciones" description="Propuestas con catálogo, ITBIS, anticipo, enlace para que el cliente las acepte y versión en PDF."
      actions={can('cotizaciones.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setCreating(true)}>Nueva cotización</Button> : undefined}>
      <div className="adm-toolbar">
        <Select label="Estado" className="adm-filter" options={toOptions(quotationStatus)} placeholder="Todos" value={status} onChange={(e) => setStatus(e.target.value)} />
        {projectFilter && <Button variant="ghost" size="sm" to="/admin/cotizaciones">Quitar filtro de proyecto</Button>}
        <span className="adm-muted">{rows.length} cotizaciones</span>
      </div>
      {quotes.error ? <ErrorState message={quotes.error} onRetry={quotes.reload} /> : !quotes.data ? <Skeleton height={44} lines={5} /> : rows.length === 0 ? (
        <EmptyState title="Sin cotizaciones" description="Crea la primera con el botón «Nueva cotización»." />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Nº</th><th scope="col">Título</th><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Emitida</th><th scope="col">Vence</th><th scope="col" className="is-end">Total (con ITBIS)</th></tr></thead>
            <tbody>
              {rows.map((q) => {
                const expired = q.valid_until < today && ['borrador', 'pendiente_revision', ...openQuotationStatuses].includes(q.status)
                return (
                  <tr key={q.id} className="is-link" onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) navigate(`/admin/cotizaciones/${q.id}`) }}>
                    <td data-label="Nº"><Link to={`/admin/cotizaciones/${q.id}`}>{quoteCode(q.number)}</Link></td>
                    <td data-label="Título">{q.title}</td>
                    <td data-label="Cliente">{q.clients?.name ?? '—'}</td>
                    <td data-label="Estado"><StatusBadge map={quotationStatus} value={expired ? 'vencida' : q.status} /></td>
                    <td data-label="Emitida">{formatDate(q.issue_date)}</td>
                    <td data-label="Vence">{formatDate(q.valid_until)}</td>
                    <td data-label="Total" className="is-end">{formatDOP(totalOf.get(q.id) ?? 0)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="Nueva cotización">
        {creating && (
          <RecordForm submitLabel="Crear y editar partidas" onCancel={() => setCreating(false)} onSubmit={create}
            initial={{ title: '', client_id: '', project_id: projectFilter ?? '' }}
            fields={[
              { name: 'title', label: 'Título', required: true, full: true, maxLength: 160 },
              { name: 'client_id', label: 'Cliente', relation: { table: 'clients', label: 'name' }, required: true },
              ...(can('proyectos.ver') ? [{ name: 'project_id', label: 'Proyecto (opcional)', relation: { table: 'projects', label: 'name' } }] : []),
            ]} />
        )}
      </Modal>
    </AdminPage>
  )
}
