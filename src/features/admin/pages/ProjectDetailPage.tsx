import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { Button, Checkbox, ErrorState, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { marginOf, pendingOf } from '../lib/finance'
import { invoicePaymentStatus, projectStatus, toOptions, transactionMethods } from '../lib/labels'
import { invoiceCode } from '../lib/invoices'
import { useAuth } from '../auth/AuthProvider'

interface Project { id: string; name: string; status: string; agreed_amount: number; client_id: string; start_date: string | null; due_date: string | null; site_url: string | null; notes: string | null; clients: { name: string; phone: string | null } | null }
interface Balance { agreed_amount: number; paid: number; expenses: number; pending: number; profit: number }
interface Task { id: string; title: string; done: boolean }
interface Activity { id: string; kind: string; description: string; created_at: string }
interface Tx { id: string; type: 'ingreso' | 'gasto'; amount: number; date: string; description: string | null; method: string | null; voided_at: string | null; void_reason: string | null; invoice_id: string | null }
interface Inv { invoice_id: string; number: number; title: string; status: string; payment_status: string; total: number; balance: number }

export function ProjectDetailPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const { can } = useAuth()
  const project = useQuery<Project>((sb) => sb.from('projects').select('*, clients(name, phone)').eq('id', id).single(), [id])
  const balance = useQuery<Balance>((sb) => sb.from('project_balances').select('*').eq('project_id', id).single(), [id])
  const tasks = useQuery<Task[]>((sb) => sb.from('project_tasks').select('id, title, done').eq('project_id', id).order('sort_order').order('created_at'), [id])
  const acts = useQuery<Activity[]>((sb) => sb.from('project_activities').select('id, kind, description, created_at').eq('project_id', id).order('created_at', { ascending: false }).limit(100), [id])
  const txs = useQuery<Tx[]>((sb) => sb.from('transactions').select('id, type, amount, date, description, method, voided_at, void_reason, invoice_id').eq('project_id', id).order('date', { ascending: false }), [id])

  const invoices = useQuery<Inv[]>((sb) => sb.from('invoice_summary').select('invoice_id, number, title, status, payment_status, total, balance').eq('project_id', id).order('number', { ascending: false }), [id])

  const [task, setTask] = useState('')
  const [note, setNote] = useState('')
  const [pay, setPay] = useState({ type: 'ingreso', amount: '', date: toISODate(new Date()), method: 'transferencia', description: '' })

  const run = async (fn: Parameters<typeof mutate>[0], after: () => void, ok?: string) => {
    try { await mutate(fn); after(); if (ok) toast.show(ok, 'success') } catch (e) { toast.show((e as Error).message, 'error') }
  }

  if (project.error) return <ErrorState message={project.error} onRetry={project.reload} />
  if (!project.data) return <Skeleton height={48} lines={5} />
  const p = project.data
  const b = balance.data
  const margin = b ? marginOf(b) : null

  const changeStatus = (status: string) => run((sb) => sb.from('projects').update({ status }).eq('id', id), () => { project.reload(); acts.reload() }, 'Estado actualizado')
  const addPayment = () => {
    const amount = Number(pay.amount)
    if (!(amount > 0)) { toast.show('El monto debe ser mayor que 0', 'error'); return }
    void run((sb) => sb.from('transactions').insert({ ...pay, amount, project_id: id, client_id: p.client_id, category: pay.type === 'ingreso' ? 'proyecto' : 'costo de proyecto', description: pay.description.trim() || null }),
      () => {
        if (pay.type === 'ingreso') void mutate((sb) => sb.from('project_activities').insert({ project_id: id, kind: 'pago', description: `Pago recibido: ${formatDOP(amount)}` })).then(acts.reload)
        setPay((s) => ({ ...s, amount: '', description: '' })); txs.reload(); balance.reload()
      }, 'Movimiento registrado')
  }

  return (
    <AdminPage title={p.name} description={`Cliente: ${p.clients?.name ?? '—'}${p.due_date ? ` · Entrega: ${formatDate(p.due_date)}` : ''}`}
      actions={<Button to="/admin/proyectos" variant="ghost" iconLeft={<ArrowLeft size={18} />}>Proyectos</Button>}>
      <div className="adm-stats">
        <StatCard label="Acordado" value={formatDOP(Number(b?.agreed_amount ?? p.agreed_amount))} />
        <StatCard label="Cobrado" value={formatDOP(Number(b?.paid ?? 0))} tone="success" />
        <StatCard label="Pendiente por cobrar" value={formatDOP(b ? pendingOf(b) : Number(p.agreed_amount))} hint="No es ingreso hasta que se cobra" tone="warning" />
        <StatCard label="Gastos del proyecto" value={formatDOP(Number(b?.expenses ?? 0))} hint={margin !== null ? `Margen sobre lo cobrado: ${margin} %` : undefined} />
      </div>

      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="p-estado">
          <h2 id="p-estado">Estado</h2>
          <div className="cluster">
            <StatusBadge map={projectStatus} value={p.status} />
            <Select label="Cambiar estado" className="adm-filter" options={toOptions(projectStatus)} value={p.status} onChange={(e) => void changeStatus(e.target.value)} />
          </div>
          {p.site_url && <p><a href={p.site_url} target="_blank" rel="noopener noreferrer">{p.site_url} ↗</a></p>}
          {p.notes && <p className="adm-muted adm-prewrap">{p.notes}</p>}
          <p className="adm-muted"><Link to={`/admin/cotizaciones?proyecto=${id}`}>Ver cotizaciones del proyecto</Link></p>
        </section>

        <section className="adm-panel" aria-labelledby="p-tareas">
          <h2 id="p-tareas">Tareas {tasks.data && <small className="adm-muted">({tasks.data.filter((t) => t.done).length}/{tasks.data.length})</small>}</h2>
          <ul className="adm-list">
            {(tasks.data ?? []).map((t) => (
              <li key={t.id}>
                <Checkbox label={t.title} checked={t.done} onChange={(e) => void run((sb) => sb.from('project_tasks').update({ done: e.target.checked }).eq('id', t.id), tasks.reload)} />
                <button type="button" className="icon-btn" aria-label={`Eliminar tarea ${t.title}`} onClick={() => void run((sb) => sb.from('project_tasks').delete().eq('id', t.id), tasks.reload)}><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
          <form className="adm-inline-form" onSubmit={(e) => { e.preventDefault(); if (task.trim()) void run((sb) => sb.from('project_tasks').insert({ project_id: id, title: task.trim().slice(0, 200), sort_order: (tasks.data?.length ?? 0) + 1 }), () => { setTask(''); tasks.reload() }) }}>
            <Input label="Nueva tarea" value={task} onChange={(e) => setTask(e.target.value)} maxLength={200} />
            <Button type="submit" disabled={!task.trim()}>Añadir</Button>
          </form>
        </section>

        <section className="adm-panel" aria-labelledby="p-pagos">
          <h2 id="p-pagos">Pagos y gastos</h2>
          <form className="adm-form__grid" onSubmit={(e) => { e.preventDefault(); addPayment() }}>
            <Select label="Tipo" options={[{ value: 'ingreso', label: 'Pago recibido (ingreso)' }, { value: 'gasto', label: 'Gasto del proyecto' }]} value={pay.type} onChange={(e) => setPay({ ...pay, type: e.target.value })} />
            <Input label="Monto (RD$)" type="number" min={0} step="any" inputMode="decimal" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
            <Input label="Fecha" type="date" required value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} />
            <Select label="Método" options={toOptions(transactionMethods)} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} />
            <Input label="Concepto" className="adm-form__full" value={pay.description} maxLength={200} onChange={(e) => setPay({ ...pay, description: e.target.value })} />
            <div className="adm-form__full"><Button type="submit">Registrar</Button></div>
          </form>
          <p className="adm-muted">Para corregir un movimiento, anúlalo en <Link to="/admin/finanzas">Finanzas</Link>. Si el cliente paga una factura, regístralo en la factura.</p>
          <ul className="adm-list adm-payments">
            {(txs.data ?? []).map((t) => (
              <li key={t.id} className={t.voided_at ? 'is-voided' : undefined}>
                <span>{formatDate(t.date)} · {t.description ?? (t.type === 'ingreso' ? 'Pago' : 'Gasto')}{t.method ? ` · ${transactionMethods[t.method]}` : ''}
                  {t.invoice_id && <> · <Link to={`/admin/facturas/${t.invoice_id}`}>factura</Link></>}
                  {t.voided_at && <small className="adm-muted"><br />Anulado: {t.void_reason}</small>}</span>
                <strong className={t.type === 'ingreso' ? 'adm-pos' : 'adm-neg'}>{t.type === 'ingreso' ? '+' : '−'}{formatDOP(Number(t.amount))}</strong>
              </li>
            ))}
            {txs.data?.length === 0 && <li className="adm-muted">Sin movimientos.</li>}
          </ul>
        </section>

        {can('facturacion.ver') && (
          <section className="adm-panel" aria-labelledby="p-facturas">
            <h2 id="p-facturas">Facturas</h2>
            <ul className="adm-list">
              {(invoices.data ?? []).map((f) => (
                <li key={f.invoice_id}>
                  <span><Link to={`/admin/facturas/${f.invoice_id}`}>{f.status === 'borrador' ? 'Borrador' : invoiceCode(f.number)}</Link> {f.title} <StatusBadge map={invoicePaymentStatus} value={f.payment_status} /></span>
                  <strong>{formatDOP(Number(f.total))}</strong>
                </li>
              ))}
              {invoices.data?.length === 0 && <li className="adm-muted">Sin facturas. Factura la cotización aceptada (anticipo, total o saldo) o crea una en Facturas.</li>}
            </ul>
          </section>
        )}

        <section className="adm-panel" aria-labelledby="p-bitacora">
          <h2 id="p-bitacora">Bitácora</h2>
          <form className="adm-inline-form adm-inline-form--stack" onSubmit={(e) => { e.preventDefault(); if (note.trim()) void run((sb) => sb.from('project_activities').insert({ project_id: id, kind: 'nota', description: note.trim().slice(0, 2000) }), () => { setNote(''); acts.reload() }) }}>
            <Textarea label="Añadir nota" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            <Button type="submit" disabled={!note.trim()}>Guardar nota</Button>
          </form>
          <ol className="adm-timeline">
            {(acts.data ?? []).map((a) => (
              <li key={a.id}><span className="adm-muted">{new Date(a.created_at).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })} · {a.kind}</span><p className="adm-prewrap">{a.description}</p></li>
            ))}
          </ol>
        </section>
      </div>
    </AdminPage>
  )
}
