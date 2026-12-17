import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Pencil, Plus, Receipt } from 'lucide-react'
import { Button, Checkbox, EmptyState, ErrorState, Modal, Select, Skeleton, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { RecordForm, toFormValues } from '../components/RecordForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { invoiceCode } from '../lib/invoices'
import { maintenancePlanLabels, maintenanceStatus } from '../lib/labels'
import { useAuth } from '../auth/AuthProvider'
import { maintenanceConfig } from './resources'

interface Contract {
  id: string; client_id: string; project_id: string | null; plan: string; monthly_fee: number; billing_day: number; status: string
  start_date: string; end_date: string | null; notes: string | null; clients: { name: string } | null; projects: { name: string } | null
}
interface BilledInvoice { id: string; number: number; status: string; maintenance_contract_id: string }

const monthStart = (offset = 0) => { const d = new Date(); return toISODate(new Date(d.getFullYear(), d.getMonth() + offset, 1)) }
const monthName = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' })

/** ¿El contrato debe facturarse en ese mes? Misma regla que bill_maintenance */
const billable = (c: Contract, month: string) => {
  const [y, m] = month.split('-').map(Number)
  const end = toISODate(new Date(y!, m!, 0))
  return c.status === 'activo' && Number(c.monthly_fee) > 0 && c.start_date <= end && (!c.end_date || c.end_date >= month)
}

/** Contratos de mantenimiento: ingreso recurrente esperado y facturación mensual sin duplicados */
export function MaintenancePage() {
  const toast = useToast()
  const { can } = useAuth()
  const [month, setMonth] = useState(monthStart())
  const [issue, setIssue] = useState(false)
  const [billing, setBilling] = useState(false)
  const [editing, setEditing] = useState<Contract | 'new' | null>(null)
  const contracts = useQuery<Contract[]>((sb) => sb.from('maintenance_contracts').select('*, clients(name), projects(name)').order('created_at', { ascending: false }), [])
  const billed = useQuery<BilledInvoice[]>((sb) => (can('facturacion.ver')
    ? sb.from('invoices').select('id, number, status, maintenance_contract_id').eq('billing_period', month).neq('status', 'anulada')
    : Promise.resolve({ data: [], error: null })), [month])
  const billedOf = useMemo(() => new Map((billed.data ?? []).map((i) => [i.maintenance_contract_id, i])), [billed.data])

  const all = contracts.data ?? []
  const active = all.filter((c) => c.status === 'activo')
  const mrr = active.reduce((s, c) => s + Number(c.monthly_fee), 0)
  const due = all.filter((c) => billable(c, month))
  const pending = due.filter((c) => !billedOf.has(c.id))

  const bill = async () => {
    setBilling(true)
    try {
      const n = await mutate<number>((sb) => sb.rpc('bill_maintenance', { p_period: month, p_issue: issue }))
      toast.show(n ? `${n} ${n === 1 ? 'factura creada' : 'facturas creadas'}${issue ? ' y emitidas' : ' en borrador'}` : 'No había nada por facturar en ese mes', n ? 'success' : 'info')
      billed.reload()
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setBilling(false) }
  }
  const save = async (v: Record<string, string | boolean>) => {
    const payload = cleanValues(v, ['monthly_fee', 'billing_day'])
    try {
      if (editing === 'new') await mutate((sb) => sb.from('maintenance_contracts').insert(payload).select('id'))
      else if (editing) {
        const r = await mutate<{ id: string }[]>((sb) => sb.from('maintenance_contracts').update(payload).eq('id', editing.id).select('id'))
        if (!r?.length) throw new Error('No se guardó: tu usuario no tiene permiso.')
      }
      toast.show('Contrato guardado', 'success'); setEditing(null); contracts.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Mantenimiento" description="Planes mensuales de los clientes y su facturación. Una factura por contrato y mes: repetir no duplica."
      actions={can('suscripciones.crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setEditing('new')}>Nuevo contrato</Button> : undefined}>
      <div className="adm-stats">
        <StatCard label="Contratos activos" value={active.length} />
        <StatCard label="Ingreso recurrente (MRR)" value={formatDOP(mrr)} hint="Esperado cada mes, antes de ITBIS. No es ingreso hasta cobrarse." tone="accent" />
        {can('facturacion.ver') && <StatCard label={`Por facturar · ${monthName(month)}`} value={pending.length} tone={pending.length ? 'warning' : 'success'} hint={`${due.length - pending.length} de ${due.length} ya facturados`} />}
      </div>

      {can('facturacion.crear') && (
        <section className="adm-panel" aria-labelledby="m-bill">
          <h2 id="m-bill"><Receipt size={18} aria-hidden="true" /> Facturar el mes</h2>
          <div className="adm-inline-form">
            <Select label="Mes" options={[{ value: monthStart(), label: monthName(monthStart()) }, { value: monthStart(1), label: monthName(monthStart(1)) }]} value={month} onChange={(e) => setMonth(e.target.value)} />
            {can('facturacion.editar') && <Checkbox label="Emitirlas ya" checked={issue} onChange={(e) => setIssue(e.target.checked)} />}
            <Button onClick={() => void bill()} loading={billing} disabled={!pending.length}>{pending.length ? `Crear ${pending.length} ${pending.length === 1 ? 'factura' : 'facturas'}` : 'Todo facturado'}</Button>
          </div>
          <p className="adm-muted">Crea la factura del mes para cada contrato activo que aún no la tenga: cuota + ITBIS, vencimiento en su día de cobro. {issue ? 'Quedarán emitidas.' : 'Quedan en borrador para revisarlas en Facturas.'}</p>
        </section>
      )}

      {contracts.error ? <ErrorState message={contracts.error} onRetry={contracts.reload} /> : !contracts.data ? <Skeleton height={44} lines={4} /> : all.length === 0 ? (
        <EmptyState title="Sin contratos" description="Crea el primero con «Nuevo contrato»." />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr>
              <th scope="col">Cliente</th><th scope="col">Plan</th><th scope="col" className="is-end">Cuota</th><th scope="col">Cobro</th><th scope="col">Estado</th>
              {can('facturacion.ver') && <th scope="col">{monthName(month)}</th>}
              <th scope="col"><span className="sr-only">Acciones</span></th>
            </tr></thead>
            <tbody>
              {all.map((c) => {
                const inv = billedOf.get(c.id)
                return (
                  <tr key={c.id}>
                    <td data-label="Cliente"><span>{can('crm.ver') ? <Link to={`/admin/clientes/${c.client_id}`}>{c.clients?.name ?? '—'}</Link> : c.clients?.name}{c.projects?.name && <small className="adm-muted"><br />{c.projects.name}</small>}</span></td>
                    <td data-label="Plan">{maintenancePlanLabels[c.plan] ?? c.plan}</td>
                    <td data-label="Cuota" className="is-end">{formatDOP(Number(c.monthly_fee))}</td>
                    <td data-label="Cobro">Día {c.billing_day}{c.end_date && <small className="adm-muted"><br />hasta {formatDate(c.end_date)}</small>}</td>
                    <td data-label="Estado"><StatusBadge map={maintenanceStatus} value={c.status} /></td>
                    {can('facturacion.ver') && (
                      <td data-label={monthName(month)}>{inv ? <Link to={`/admin/facturas/${inv.id}`}>{inv.status === 'borrador' ? 'Borrador' : invoiceCode(inv.number)}</Link>
                        : billable(c, month) ? <span className="adm-neg">Por facturar</span> : <span className="adm-muted">—</span>}</td>
                    )}
                    <td className="adm-table__actions">{can('suscripciones.editar') && <button type="button" className="icon-btn" onClick={() => setEditing(c)} aria-label="Editar contrato"><Pencil size={16} /></button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo contrato' : 'Editar contrato'} size="lg">
        {editing !== null && <RecordForm fields={maintenanceConfig.fields} onCancel={() => setEditing(null)} onSubmit={save}
          initial={toFormValues(maintenanceConfig.fields, editing === 'new' ? null : (editing as unknown as Record<string, unknown>), maintenanceConfig.defaults)} />}
      </Modal>
    </AdminPage>
  )
}
