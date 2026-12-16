import { Link } from 'react-router'
import { useMemo, useState } from 'react'
import { Ban, Download, Pencil, Plus } from 'lucide-react'
import { Button, Checkbox, EmptyState, ErrorState, Input, Modal, Select, Skeleton, Tabs, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { RecordForm, toFormValues, type FieldDef } from '../components/RecordForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { inRange, marginOf, monthBounds, monthLabel, monthlyReport, pendingOf, totals } from '../lib/finance'
import { agingBuckets, agingReport, byCategory, invoiceCode } from '../lib/invoices'
import { toCSV, downloadCSV } from '../lib/csv'
import { expenseCategories, incomeCategories, invoicePaymentStatus, projectStatus, toOptions, transactionMethods } from '../lib/labels'
import { useAuth } from '../auth/AuthProvider'
import type { InvoiceRow } from './InvoicesPage'

interface Tx {
  id: string; type: 'ingreso' | 'gasto'; amount: number; date: string; category: string; description: string | null; method: string | null
  reference: string | null; supplier: string | null; project_id: string | null; client_id: string | null; invoice_id: string | null
  voided_at: string | null; void_reason: string | null
  projects: { name: string } | null; clients: { name: string } | null; invoices: { number: number } | null
}
interface Balance { project_id: string; name: string; status: string; agreed_amount: number; paid: number; expenses: number; profit: number; invoiced: number }

const fields: FieldDef[] = [
  { name: 'type', label: 'Tipo', type: 'select', options: [{ value: 'ingreso', label: 'Ingreso (dinero recibido)' }, { value: 'gasto', label: 'Gasto' }], required: true },
  { name: 'amount', label: 'Monto (RD$)', type: 'number', min: 0.01, required: true },
  { name: 'date', label: 'Fecha', type: 'date', required: true },
  { name: 'category', label: 'Categoría', required: true, maxLength: 60, hint: `Ingresos: ${incomeCategories.join(', ')}. Gastos: ${expenseCategories.join(', ')}.` },
  { name: 'method', label: 'Método', type: 'select', options: toOptions(transactionMethods) },
  { name: 'reference', label: 'Referencia', maxLength: 120, hint: 'Nº de transferencia o recibo' },
  { name: 'supplier', label: 'Proveedor (gastos)', maxLength: 120 },
  { name: 'project_id', label: 'Proyecto', relation: { table: 'projects', label: 'name' } },
  { name: 'client_id', label: 'Cliente', relation: { table: 'clients', label: 'name' } },
  { name: 'description', label: 'Concepto', type: 'textarea' },
]

/**
 * Dinero realmente cobrado y gastado (tabla transactions). Lo pendiente por cobrar se
 * muestra aparte y nunca se suma como ingreso. Los movimientos no se borran: se anulan.
 */
export function FinancePage() {
  const toast = useToast()
  const { can } = useAuth()
  const month = monthBounds()
  const [from, setFrom] = useState(month.from)
  const [to, setTo] = useState(month.to)
  const [type, setType] = useState('')
  const [showVoided, setShowVoided] = useState(false)
  const [editing, setEditing] = useState<Tx | 'new' | null>(null)
  const [voiding, setVoiding] = useState<Tx | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const txs = useQuery<Tx[]>((sb) => sb.from('transactions').select('*, projects(name), clients(name), invoices(number)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(5000), [])
  const balances = useQuery<Balance[]>((sb) => sb.from('project_balances').select('*'), [])
  const invoices = useQuery<InvoiceRow[]>((sb) => sb.from('invoice_summary').select('*').eq('status', 'emitida').gt('balance', 0).order('due_date'), [])

  const active = useMemo(() => (txs.data ?? []).filter((t) => !t.voided_at), [txs.data])
  const inPeriod = useMemo(() => inRange(txs.data ?? [], from, to).filter((t) => !type || t.type === type), [txs.data, from, to, type])
  const listed = showVoided ? inPeriod : inPeriod.filter((t) => !t.voided_at)
  const voidedCount = inPeriod.filter((t) => t.voided_at).length
  const sum = totals(inPeriod.filter((t) => !t.voided_at))
  const pending = (balances.data ?? []).filter((b) => b.status !== 'cancelado').reduce((s, b) => s + pendingOf(b), 0)
  const receivable = (invoices.data ?? []).reduce((s, r) => s + Number(r.balance), 0)
  const aging = agingReport(invoices.data ?? [])
  const monthly = useMemo(() => monthlyReport(active.filter((t) => t.date >= `${new Date().getFullYear() - 1}-01-01`)), [active])
  const expensesByCat = byCategory(inRange(active, from, to).filter((t) => t.type === 'gasto'))

  const save = async (v: Record<string, string | boolean>) => {
    const payload = cleanValues(v, ['amount'])
    try {
      if (editing === 'new') await mutate((sb) => sb.from('transactions').insert(payload).select('id'))
      else if (editing) {
        const rows = await mutate<{ id: string }[]>((sb) => sb.from('transactions').update(payload).eq('id', editing.id).select('id'))
        if (!rows?.length) throw new Error('No se guardó: tu usuario no tiene permiso para editar movimientos.')
      }
      toast.show('Movimiento guardado', 'success'); setEditing(null); txs.reload(); balances.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const confirmVoid = async () => {
    if (!voiding) return
    if (reason.trim().length < 3) { toast.show('Escribe el motivo de la anulación', 'error'); return }
    setBusy(true)
    try {
      await mutate((sb) => sb.rpc('void_transaction', { p_id: voiding.id, p_reason: reason.trim() }))
      toast.show('Movimiento anulado', 'success'); setVoiding(null); setReason(''); txs.reload(); balances.reload(); invoices.reload()
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(false) }
  }
  const exportCSV = () => {
    const csv = toCSV(listed, [
      { header: 'Fecha', value: (t) => t.date },
      { header: 'Tipo', value: (t) => t.type },
      { header: 'Monto', value: (t) => Number(t.amount) },
      { header: 'Categoría', value: (t) => t.category },
      { header: 'Concepto', value: (t) => t.description },
      { header: 'Método', value: (t) => (t.method ? transactionMethods[t.method] : '') },
      { header: 'Referencia', value: (t) => t.reference },
      { header: 'Proveedor', value: (t) => t.supplier },
      { header: 'Proyecto', value: (t) => t.projects?.name },
      { header: 'Cliente', value: (t) => t.clients?.name },
      { header: 'Factura', value: (t) => (t.invoices ? invoiceCode(t.invoices.number) : '') },
      { header: 'Anulado', value: (t) => (t.voided_at ? `Sí: ${t.void_reason}` : '') },
    ])
    downloadCSV(`movimientos_${from || 'inicio'}_${to || 'hoy'}.csv`, csv)
  }

  const movements = txs.error ? <ErrorState message={txs.error} onRetry={txs.reload} /> : !txs.data ? <Skeleton height={44} lines={5} /> : listed.length === 0 ? (
    <EmptyState title="Sin movimientos en este periodo" />
  ) : (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead><tr><th scope="col">Fecha</th><th scope="col">Concepto</th><th scope="col">Categoría</th><th scope="col">Proyecto / cliente</th><th scope="col" className="is-end">Monto</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {listed.map((t) => (
            <tr key={t.id} className={t.voided_at ? 'is-voided' : undefined}>
              <td data-label="Fecha">{formatDate(t.date)}</td>
              <td data-label="Concepto"><span>
                {t.description ?? '—'}
                {t.method && <small className="adm-muted"> · {transactionMethods[t.method]}</small>}
                {t.supplier && <small className="adm-muted"> · {t.supplier}</small>}
                {t.invoice_id && t.invoices && <small> · <Link to={`/admin/facturas/${t.invoice_id}`}>{invoiceCode(t.invoices.number)}</Link></small>}
                {t.voided_at && <small className="adm-muted"><br />Anulado: {t.void_reason}</small>}
              </span></td>
              <td data-label="Categoría">{t.category}</td>
              <td data-label="Proyecto">{t.projects?.name ?? t.clients?.name ?? '—'}</td>
              <td data-label="Monto" className={`is-end ${t.type === 'ingreso' ? 'adm-pos' : 'adm-neg'}`}>{t.type === 'ingreso' ? '+' : '−'}{formatDOP(Number(t.amount))}</td>
              <td className="adm-table__actions">
                {!t.voided_at && can('finanzas.editar') && <>
                  {!t.invoice_id && <button type="button" className="icon-btn" onClick={() => setEditing(t)} aria-label="Editar movimiento"><Pencil size={16} /></button>}
                  <button type="button" className="icon-btn" onClick={() => { setReason(''); setVoiding(t) }} aria-label="Anular movimiento"><Ban size={16} /></button>
                </>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  const receivables = invoices.error ? <ErrorState message={invoices.error} onRetry={invoices.reload} /> : !invoices.data ? <Skeleton height={44} lines={3} /> : (
    <div className="stack">
      <div className="adm-aging">
        {agingBuckets.map((b) => <StatCard key={b.id} label={b.label} value={formatDOP(aging[b.id].amount)} hint={`${aging[b.id].count} ${aging[b.id].count === 1 ? 'factura' : 'facturas'}`} tone={b.id === 'al_dia' ? undefined : b.id === 'd1_30' ? 'warning' : 'danger'} />)}
      </div>
      {invoices.data.length === 0 ? <EmptyState title="Nada pendiente de cobro" description="Todas las facturas emitidas están pagadas." /> : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Factura</th><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Vence</th><th scope="col" className="is-end">Saldo</th></tr></thead>
            <tbody>
              {invoices.data.map((r) => (
                <tr key={r.invoice_id}>
                  <td data-label="Factura"><Link to={`/admin/facturas/${r.invoice_id}`}>{invoiceCode(r.number)}</Link> <small className="adm-muted">{r.title}</small></td>
                  <td data-label="Cliente">{r.client_name ?? '—'}</td>
                  <td data-label="Estado"><StatusBadge map={invoicePaymentStatus} value={r.payment_status} />{r.days_overdue > 0 && <small className="adm-muted"> {r.days_overdue} d</small>}</td>
                  <td data-label="Vence">{formatDate(r.due_date)}</td>
                  <td data-label="Saldo" className="is-end"><strong>{formatDOP(Number(r.balance))}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )

  return (
    <AdminPage title="Finanzas" description="Dinero realmente cobrado y gastado. Lo pendiente por cobrar se muestra aparte. Los movimientos no se borran: se anulan con un motivo."
      actions={<>
        {can('finanzas.exportar') && <Button variant="outline" iconLeft={<Download size={18} />} onClick={exportCSV} disabled={!listed.length}>Exportar CSV</Button>}
        {can('finanzas.crear') && <Button iconLeft={<Plus size={18} />} onClick={() => setEditing('new')}>Nuevo movimiento</Button>}
      </>}>
      <div className="adm-toolbar">
        <Input label="Desde" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="adm-filter" />
        <Input label="Hasta" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="adm-filter" />
        <Select label="Tipo" className="adm-filter" options={[{ value: 'ingreso', label: 'Ingresos' }, { value: 'gasto', label: 'Gastos' }]} placeholder="Todos" value={type} onChange={(e) => setType(e.target.value)} />
        <div className="cluster">
          <Button size="sm" variant="ghost" onClick={() => { setFrom(month.from); setTo(month.to) }}>Este mes</Button>
          <Button size="sm" variant="ghost" onClick={() => { setFrom(`${new Date().getFullYear()}-01-01`); setTo(toISODate(new Date())) }}>Este año</Button>
          <Button size="sm" variant="ghost" onClick={() => { setFrom(''); setTo('') }}>Todo</Button>
        </div>
        <Checkbox label={`Mostrar anulados${voidedCount ? ` (${voidedCount})` : ''}`} checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} />
      </div>
      <div className="adm-stats">
        <StatCard label="Ingresos del periodo" value={formatDOP(sum.income)} tone="success" />
        <StatCard label="Gastos del periodo" value={formatDOP(sum.expenses)} tone="danger" />
        <StatCard label="Resultado neto" value={formatDOP(sum.net)} tone={sum.net >= 0 ? 'accent' : 'danger'} />
        <StatCard label="Facturas por cobrar" value={formatDOP(receivable)} hint="Saldo de facturas emitidas. No es ingreso." tone="warning" />
        <StatCard label="Pendiente en proyectos" value={formatDOP(pending)} hint="Acordado − cobrado en proyectos activos, facturado o no." />
      </div>

      <Tabs label="Vistas de finanzas" items={[
        { id: 'movimientos', label: 'Movimientos', content: movements },
        { id: 'cobrar', label: 'Por cobrar', content: receivables },
        { id: 'gastos', label: 'Gastos por categoría', content: expensesByCat.length === 0 ? <EmptyState title="Sin gastos en este periodo" /> : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th scope="col">Categoría</th><th scope="col">Peso</th><th scope="col" className="is-end">%</th><th scope="col" className="is-end">Monto</th></tr></thead>
              <tbody>
                {expensesByCat.map((c) => (
                  <tr key={c.category}>
                    <td data-label="Categoría">{c.category}</td>
                    <td data-label="Peso"><div className="adm-bar" aria-hidden="true"><span style={{ width: `${c.share}%` }} /></div></td>
                    <td data-label="%" className="is-end">{c.share} %</td>
                    <td data-label="Monto" className="is-end adm-neg">{formatDOP(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) },
        { id: 'mensual', label: 'Por mes', content: (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th scope="col">Mes</th><th scope="col" className="is-end">Ingresos</th><th scope="col" className="is-end">Gastos</th><th scope="col" className="is-end">Neto</th></tr></thead>
              <tbody>
                {monthly.map((m) => (
                  <tr key={m.month}><td data-label="Mes">{monthLabel(m.month)}</td><td data-label="Ingresos" className="is-end adm-pos">{formatDOP(m.income)}</td><td data-label="Gastos" className="is-end adm-neg">{formatDOP(m.expenses)}</td><td data-label="Neto" className="is-end"><strong>{formatDOP(m.net)}</strong></td></tr>
                ))}
                {monthly.length === 0 && <tr><td colSpan={4} className="adm-muted">Sin datos desde el año pasado.</td></tr>}
              </tbody>
            </table>
          </div>
        ) },
        { id: 'rentabilidad', label: 'Por proyecto', content: (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th scope="col">Proyecto</th><th scope="col">Estado</th><th scope="col" className="is-end">Acordado</th><th scope="col" className="is-end">Facturado</th><th scope="col" className="is-end">Cobrado</th><th scope="col" className="is-end">Pendiente</th><th scope="col" className="is-end">Gastos</th><th scope="col" className="is-end">Ganancia</th><th scope="col" className="is-end">Margen</th></tr></thead>
              <tbody>
                {(balances.data ?? []).map((b) => {
                  const m = marginOf(b)
                  return (
                    <tr key={b.project_id}>
                      <td data-label="Proyecto">{can('proyectos.ver') ? <Link to={`/admin/proyectos/${b.project_id}`}>{b.name}</Link> : b.name}</td>
                      <td data-label="Estado">{projectStatus[b.status]?.label ?? b.status}</td>
                      <td data-label="Acordado" className="is-end">{formatDOP(Number(b.agreed_amount))}</td>
                      <td data-label="Facturado" className="is-end">{formatDOP(Number(b.invoiced ?? 0))}</td>
                      <td data-label="Cobrado" className="is-end adm-pos">{formatDOP(Number(b.paid))}</td>
                      <td data-label="Pendiente" className="is-end">{formatDOP(pendingOf(b))}</td>
                      <td data-label="Gastos" className="is-end adm-neg">{formatDOP(Number(b.expenses))}</td>
                      <td data-label="Ganancia" className="is-end"><strong>{formatDOP(Number(b.profit))}</strong></td>
                      <td data-label="Margen" className="is-end">{m === null ? '—' : `${m} %`}</td>
                    </tr>
                  )
                })}
                {(balances.data ?? []).length === 0 && <tr><td colSpan={9} className="adm-muted">Sin proyectos.</td></tr>}
              </tbody>
            </table>
          </div>
        ) },
      ]} />

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo movimiento' : 'Editar movimiento'} size="lg"
        description={editing === 'new' ? 'Los pagos de facturas se registran desde la factura, para que su saldo cuadre.' : undefined}>
        {editing !== null && <RecordForm fields={fields} onCancel={() => setEditing(null)} onSubmit={save}
          initial={toFormValues(fields, editing === 'new' ? null : (editing as unknown as Record<string, unknown>), { type: 'ingreso', date: toISODate(new Date()), category: 'proyecto', method: 'transferencia' })} />}
      </Modal>
      <Modal open={voiding !== null} onClose={() => setVoiding(null)} title="¿Anular movimiento?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setVoiding(null)}>Cancelar</Button><Button variant="danger" loading={busy} onClick={() => void confirmVoid()}>Anular</Button></>}>
        <p>{voiding && `${voiding.type === 'ingreso' ? 'Ingreso' : 'Gasto'} de ${formatDOP(Number(voiding.amount))} del ${formatDate(voiding.date)}.`} Se conserva en el historial marcado como anulado y deja de contar en los totales.</p>
        {voiding?.invoice_id && <p className="adm-muted">Es un pago de factura: el saldo de la factura volverá a subir.</p>}
        <Textarea label="Motivo" required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
      </Modal>
    </AdminPage>
  )
}
