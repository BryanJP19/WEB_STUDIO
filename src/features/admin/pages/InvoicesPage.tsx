import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Plus } from 'lucide-react'
import { Button, EmptyState, ErrorState, Input, Modal, Select, Skeleton, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { RecordForm } from '../components/RecordForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { invoiceCode } from '../lib/invoices'
import { round2 } from '../lib/quoteMath'
import { invoiceKinds, invoicePaymentStatus, toOptions } from '../lib/labels'
import { useAuth } from '../auth/AuthProvider'

export interface InvoiceRow {
  invoice_id: string; number: number; kind: string; title: string; status: string; client_id: string; client_name: string | null
  project_id: string | null; project_name: string | null; quotation_id: string | null; issue_date: string; due_date: string
  total: number; paid: number; balance: number; payment_status: string; days_overdue: number
}
interface Settings { invoice_due_days: number; invoice_terms: string | null; quote_terms: string | null; itbis_rate: number }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const addDays = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return toISODate(d) }

export function InvoicesPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useAuth()
  const [params, setParams] = useSearchParams()
  const status = params.get('estado') ?? ''
  const client = params.get('cliente') ?? ''
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [creating, setCreating] = useState(false)
  const rows = useQuery<InvoiceRow[]>((sb) => sb.from('invoice_summary').select('*').order('number', { ascending: false }).limit(2000), [])
  const settings = useQuery<Settings>((sb) => sb.from('settings').select('invoice_due_days, invoice_terms, quote_terms, itbis_rate').eq('id', 1).maybeSingle(), [])

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (rows.data ?? []).filter((r) =>
      (!status || r.payment_status === status) && (!client || r.client_id === client)
      && (!from || r.issue_date >= from) && (!to || r.issue_date <= to)
      && (!term || `${invoiceCode(r.number)} ${r.title} ${r.client_name ?? ''} ${r.project_name ?? ''}`.toLowerCase().includes(term)))
  }, [rows.data, status, client, from, to, q])

  // Solo facturas emitidas: los borradores y las anuladas no son deuda del cliente
  const issued = filtered.filter((r) => r.status === 'emitida')
  const sum = (list: InvoiceRow[], k: 'total' | 'paid' | 'balance') => round2(list.reduce((s, r) => s + Number(r[k]), 0))
  const overdue = issued.filter((r) => r.payment_status === 'vencida')

  const create = async (v: Record<string, string | boolean>) => {
    const s = settings.data
    try {
      const row = await mutate<{ id: string }>((sb) => sb.from('invoices').insert({
        ...cleanValues(v), issue_date: toISODate(new Date()), due_date: addDays(s?.invoice_due_days ?? 15),
        tax_rate: s?.itbis_rate ?? 18, terms: s?.invoice_terms ?? s?.quote_terms ?? null,
      }).select('id').single())
      if (row) navigate(`/admin/facturas/${row.id}`)
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Facturas" description="Facturas a clientes, pagos y saldo pendiente. Documentos internos sin valor fiscal (sin NCF ni e-CF)."
      actions={can('facturacion.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setCreating(true)}>Nueva factura</Button> : undefined}>
      <div className="adm-toolbar">
        <Input label="Buscar" className="adm-filter" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nº, título, cliente…" />
        <Select label="Estado" className="adm-filter" options={toOptions(invoicePaymentStatus)} placeholder="Todos" value={status} onChange={(e) => setFilter('estado', e.target.value)} />
        <Input label="Emitida desde" type="date" className="adm-filter" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Hasta" type="date" className="adm-filter" value={to} onChange={(e) => setTo(e.target.value)} />
        {client && <Button variant="ghost" size="sm" onClick={() => setFilter('cliente', '')}>Quitar filtro de cliente</Button>}
      </div>
      <div className="adm-stats">
        <StatCard label="Facturado" value={formatDOP(sum(issued, 'total'))} hint={plural(issued.length, 'factura emitida', 'facturas emitidas')} />
        <StatCard label="Cobrado" value={formatDOP(sum(issued, 'paid'))} tone="success" />
        <StatCard label="Por cobrar" value={formatDOP(sum(issued, 'balance'))} tone="warning" />
        <StatCard label="Vencido" value={formatDOP(sum(overdue, 'balance'))} hint={plural(overdue.length, 'factura vencida', 'facturas vencidas')} tone="danger" />
      </div>

      {rows.error ? <ErrorState message={rows.error} onRetry={rows.reload} /> : !rows.data ? <Skeleton height={44} lines={5} /> : filtered.length === 0 ? (
        <EmptyState title={rows.data.length ? 'Ninguna factura con estos filtros' : 'Sin facturas'}
          description={rows.data.length ? undefined : 'Crea una desde aquí o factura una cotización aceptada (anticipo, total o saldo).'} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Nº</th><th scope="col">Concepto</th><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Vence</th><th scope="col" className="is-end">Total</th><th scope="col" className="is-end">Saldo</th></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.invoice_id} className={`is-link${r.status === 'anulada' ? ' is-muted' : ''}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) navigate(`/admin/facturas/${r.invoice_id}`) }}>
                  <td data-label="Nº"><Link to={`/admin/facturas/${r.invoice_id}`}>{r.status === 'borrador' ? 'Borrador' : invoiceCode(r.number)}</Link></td>
                  <td data-label="Concepto"><span>{r.title}{r.kind !== 'manual' && <small className="adm-muted"> · {invoiceKinds[r.kind]}</small>}</span></td>
                  <td data-label="Cliente">{r.client_name ?? '—'}</td>
                  <td data-label="Estado"><StatusBadge map={invoicePaymentStatus} value={r.payment_status} />{r.days_overdue > 0 && <small className="adm-muted"> {r.days_overdue} d</small>}</td>
                  <td data-label="Vence">{formatDate(r.due_date)}</td>
                  <td data-label="Total" className="is-end">{formatDOP(Number(r.total))}</td>
                  <td data-label="Saldo" className="is-end">{r.status === 'emitida' ? <strong>{formatDOP(Number(r.balance))}</strong> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nueva factura" description="Se crea como borrador: añades las partidas y la emites cuando esté lista.">
        {creating && (
          <RecordForm submitLabel="Crear y añadir partidas" onCancel={() => setCreating(false)} onSubmit={create}
            initial={{ title: '', client_id: client, project_id: '' }}
            fields={[
              { name: 'title', label: 'Concepto', required: true, full: true, maxLength: 160, hint: 'Por ejemplo: «Hosting y dominio 2027» o «Diseño de logo».' },
              { name: 'client_id', label: 'Cliente', relation: { table: 'clients', label: 'name' }, required: true },
              { name: 'project_id', label: 'Proyecto (opcional)', relation: { table: 'projects', label: 'name' } },
            ]} />
        )}
      </Modal>
    </AdminPage>
  )
}
