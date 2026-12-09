import { Link } from 'react-router'
import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, EmptyState, ErrorState, Input, Modal, Select, Skeleton, Tabs, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard } from '../components/AdminPage'
import { RecordForm, toFormValues, type FieldDef } from '../components/RecordForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { inRange, marginOf, monthBounds, monthLabel, monthlyReport, pendingOf, totals } from '../lib/finance'
import { projectStatus, toOptions, transactionMethods } from '../lib/labels'

interface Tx { id: string; type: 'ingreso' | 'gasto'; amount: number; date: string; category: string; description: string | null; method: string | null; reference: string | null; project_id: string | null; client_id: string | null; projects: { name: string } | null; clients: { name: string } | null }
interface Balance { project_id: string; name: string; status: string; agreed_amount: number; paid: number; expenses: number; profit: number }

const fields: FieldDef[] = [
  { name: 'type', label: 'Tipo', type: 'select', options: [{ value: 'ingreso', label: 'Ingreso (dinero recibido)' }, { value: 'gasto', label: 'Gasto' }], required: true },
  { name: 'amount', label: 'Monto (RD$)', type: 'number', min: 0.01, required: true },
  { name: 'date', label: 'Fecha', type: 'date', required: true },
  { name: 'category', label: 'Categoría', required: true, hint: 'proyecto, mantenimiento, hosting, herramientas…' },
  { name: 'method', label: 'Método', type: 'select', options: toOptions(transactionMethods) },
  { name: 'reference', label: 'Referencia', hint: 'Nº de transferencia o recibo' },
  { name: 'project_id', label: 'Proyecto', relation: { table: 'projects', label: 'name' } },
  { name: 'client_id', label: 'Cliente', relation: { table: 'clients', label: 'name' } },
  { name: 'description', label: 'Concepto', type: 'textarea' },
]

/** Ingresos y gastos REALES. Lo pendiente por cobrar se muestra aparte y nunca se suma como ingreso. */
export function FinancePage() {
  const toast = useToast()
  const month = monthBounds()
  const [from, setFrom] = useState(month.from)
  const [to, setTo] = useState(month.to)
  const [type, setType] = useState('')
  const [editing, setEditing] = useState<Tx | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Tx | null>(null)
  const txs = useQuery<Tx[]>((sb) => sb.from('transactions').select('*, projects(name), clients(name)').order('date', { ascending: false }).limit(5000), [])
  const balances = useQuery<Balance[]>((sb) => sb.from('project_balances').select('*'), [])

  const filtered = useMemo(() => inRange(txs.data ?? [], from, to).filter((t) => !type || t.type === type), [txs.data, from, to, type])
  const sum = totals(filtered)
  const pending = (balances.data ?? []).filter((b) => b.status !== 'cancelado').reduce((s, b) => s + pendingOf(b), 0)
  const monthly = useMemo(() => monthlyReport((txs.data ?? []).filter((t) => t.date >= `${new Date().getFullYear() - 1}-01-01`)), [txs.data])

  const save = async (v: Record<string, string | boolean>) => {
    const payload = cleanValues(v, ['amount'])
    try {
      if (editing === 'new') await mutate((sb) => sb.from('transactions').insert(payload))
      else if (editing) await mutate((sb) => sb.from('transactions').update(payload).eq('id', editing.id))
      toast.show('Movimiento guardado', 'success'); setEditing(null); txs.reload(); balances.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const remove = async () => {
    if (!deleting) return
    try { await mutate((sb) => sb.from('transactions').delete().eq('id', deleting.id)); setDeleting(null); txs.reload(); balances.reload() } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const movements = txs.error ? <ErrorState message={txs.error} onRetry={txs.reload} /> : !txs.data ? <Skeleton height={44} lines={5} /> : filtered.length === 0 ? (
    <EmptyState title="Sin movimientos en este periodo" />
  ) : (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead><tr><th scope="col">Fecha</th><th scope="col">Concepto</th><th scope="col">Categoría</th><th scope="col">Proyecto / cliente</th><th scope="col" className="is-end">Monto</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {filtered.map((t) => (
            <tr key={t.id}>
              <td data-label="Fecha">{formatDate(t.date)}</td>
              <td data-label="Concepto"><span>{t.description ?? '—'}{t.method && <small className="adm-muted"> · {transactionMethods[t.method]}</small>}</span></td>
              <td data-label="Categoría">{t.category}</td>
              <td data-label="Proyecto">{t.projects?.name ?? t.clients?.name ?? '—'}</td>
              <td data-label="Monto" className={`is-end ${t.type === 'ingreso' ? 'adm-pos' : 'adm-neg'}`}>{t.type === 'ingreso' ? '+' : '−'}{formatDOP(Number(t.amount))}</td>
              <td className="adm-table__actions">
                <button type="button" className="icon-btn" onClick={() => setEditing(t)} aria-label="Editar movimiento"><Pencil size={16} /></button>
                <button type="button" className="icon-btn" onClick={() => setDeleting(t)} aria-label="Eliminar movimiento"><Trash2 size={16} /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <AdminPage title="Finanzas" description="Dinero realmente cobrado y gastado. Lo pendiente por cobrar se muestra aparte."
      actions={<Button iconLeft={<Plus size={18} />} onClick={() => setEditing('new')}>Nuevo movimiento</Button>}>
      <div className="adm-toolbar">
        <Input label="Desde" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="adm-filter" />
        <Input label="Hasta" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="adm-filter" />
        <Select label="Tipo" className="adm-filter" options={[{ value: 'ingreso', label: 'Ingresos' }, { value: 'gasto', label: 'Gastos' }]} placeholder="Todos" value={type} onChange={(e) => setType(e.target.value)} />
        <div className="cluster">
          <Button size="sm" variant="ghost" onClick={() => { setFrom(month.from); setTo(month.to) }}>Este mes</Button>
          <Button size="sm" variant="ghost" onClick={() => { setFrom(`${new Date().getFullYear()}-01-01`); setTo(toISODate(new Date())) }}>Este año</Button>
          <Button size="sm" variant="ghost" onClick={() => { setFrom(''); setTo('') }}>Todo</Button>
        </div>
      </div>
      <div className="adm-stats">
        <StatCard label="Ingresos del periodo" value={formatDOP(sum.income)} tone="success" />
        <StatCard label="Gastos del periodo" value={formatDOP(sum.expenses)} tone="danger" />
        <StatCard label="Resultado neto" value={formatDOP(sum.net)} tone={sum.net >= 0 ? 'accent' : 'danger'} />
        <StatCard label="Pendiente por cobrar" value={formatDOP(pending)} hint="Total acordado − cobrado en proyectos activos. No es ingreso." tone="warning" />
      </div>

      <Tabs label="Vistas de finanzas" items={[
        { id: 'movimientos', label: 'Movimientos', content: movements },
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
              <thead><tr><th scope="col">Proyecto</th><th scope="col">Estado</th><th scope="col" className="is-end">Acordado</th><th scope="col" className="is-end">Cobrado</th><th scope="col" className="is-end">Pendiente</th><th scope="col" className="is-end">Gastos</th><th scope="col" className="is-end">Ganancia</th><th scope="col" className="is-end">Margen</th></tr></thead>
              <tbody>
                {(balances.data ?? []).map((b) => {
                  const m = marginOf(b)
                  return (
                    <tr key={b.project_id}>
                      <td data-label="Proyecto"><Link to={`/admin/proyectos/${b.project_id}`}>{b.name}</Link></td>
                      <td data-label="Estado">{projectStatus[b.status]?.label ?? b.status}</td>
                      <td data-label="Acordado" className="is-end">{formatDOP(Number(b.agreed_amount))}</td>
                      <td data-label="Cobrado" className="is-end adm-pos">{formatDOP(Number(b.paid))}</td>
                      <td data-label="Pendiente" className="is-end">{formatDOP(pendingOf(b))}</td>
                      <td data-label="Gastos" className="is-end adm-neg">{formatDOP(Number(b.expenses))}</td>
                      <td data-label="Ganancia" className="is-end"><strong>{formatDOP(Number(b.profit))}</strong></td>
                      <td data-label="Margen" className="is-end">{m === null ? '—' : `${m} %`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) },
      ]} />

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo movimiento' : 'Editar movimiento'} size="lg">
        {editing !== null && <RecordForm fields={fields} onCancel={() => setEditing(null)} onSubmit={save}
          initial={toFormValues(fields, editing === 'new' ? null : (editing as unknown as Record<string, unknown>), { type: 'ingreso', date: toISODate(new Date()), category: 'proyecto', method: 'transferencia' })} />}
      </Modal>
      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="¿Eliminar movimiento?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>Cancelar</Button><Button variant="danger" onClick={() => void remove()}>Eliminar</Button></>}>
        <p>{deleting && `${deleting.type === 'ingreso' ? 'Ingreso' : 'Gasto'} de ${formatDOP(Number(deleting.amount))} del ${formatDate(deleting.date)}.`}</p>
      </Modal>
    </AdminPage>
  )
}
