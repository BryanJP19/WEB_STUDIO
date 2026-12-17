import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { ArrowLeft, CalendarClock, Crown, Pencil, Plus, UserMinus } from 'lucide-react'
import { Badge, Button, Checkbox, ErrorState, Input, Modal, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { TaskForm, taskPayload, type TaskRow, type TaskValues } from '../components/TaskForm'
import { mutate, useQuery } from '../lib/data'
import { marginOf, pendingOf } from '../lib/finance'
import { activeProjectStatuses, invoicePaymentStatus, projectStatus, taskPriority, taskStatus, toOptions, transactionMethods } from '../lib/labels'
import { invoiceCode } from '../lib/invoices'
import { isOverdue, progressOf, sortTasks } from '../lib/tasks'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { canSeeMoney } from '../auth/roles'

interface Project {
  id: string; name: string; status: string; client_id: string; start_date: string | null; due_date: string | null
  site_url: string | null; repo_url: string | null; notes: string | null; clients: { name: string; phone: string | null } | null
}
interface Balance { agreed_amount: number; paid: number; expenses: number; pending: number; profit: number }
interface Member { user_id: string; is_lead: boolean }
interface Activity { id: string; kind: string; description: string; created_at: string; created_by: string | null }
interface Tx { id: string; type: 'ingreso' | 'gasto'; amount: number; date: string; description: string | null; method: string | null; voided_at: string | null; void_reason: string | null; invoice_id: string | null }
interface Inv { invoice_id: string; number: number; title: string; status: string; payment_status: string; total: number; balance: number }
interface EditValues { name: string; start_date: string; due_date: string; site_url: string; repo_url: string; notes: string; agreed_amount: string }

const none = Promise.resolve({ data: [], error: null })
/** «Estado: en_diseno → en_desarrollo» → «Estado: En diseño → En desarrollo» */
const readable = (kind: string, text: string) => kind === 'estado' ? text.replace(/[a-z_]+/g, (code) => projectStatus[code]?.label ?? code) : text
const kindLabels: Record<string, string> = { nota: 'Nota', estado: 'Estado', pago: 'Pago', entrega: 'Entrega', reunion: 'Reunión', tarea: 'Tarea', equipo: 'Equipo' }

export function ProjectDetailPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : ''
  const money = canSeeMoney(can)
  const { team, nameOf } = useTeam()
  const project = useQuery<Project>((sb) => sb.from('projects').select('id, name, status, client_id, start_date, due_date, site_url, repo_url, notes, clients(name, phone)').eq('id', id).single(), [id])
  const balance = useQuery<Balance | null>((sb) => (money ? sb.from('project_balances').select('*').eq('project_id', id).maybeSingle() : Promise.resolve({ data: null, error: null })), [id, money])
  const tasks = useQuery<TaskRow[]>((sb) => (can('tareas.ver') ? sb.from('project_tasks').select('id, project_id, title, description, status, priority, assignee_id, due_date, estimated_hours, completed_at').eq('project_id', id).order('created_at') : none), [id])
  const members = useQuery<Member[]>((sb) => sb.from('project_members').select('user_id, is_lead').eq('project_id', id), [id])
  const acts = useQuery<Activity[]>((sb) => sb.from('project_activities').select('id, kind, description, created_at, created_by').eq('project_id', id).order('created_at', { ascending: false }).limit(100), [id])
  const txs = useQuery<Tx[]>((sb) => (can('finanzas.ver') ? sb.from('transactions').select('id, type, amount, date, description, method, voided_at, void_reason, invoice_id').eq('project_id', id).order('date', { ascending: false }) : none), [id])
  const invoices = useQuery<Inv[]>((sb) => (can('facturacion.ver') ? sb.from('invoice_summary').select('invoice_id, number, title, status, payment_status, total, balance').eq('project_id', id).order('number', { ascending: false }) : none), [id])

  const [newTask, setNewTask] = useState('')
  const [task, setTask] = useState<TaskRow | null>(null)
  const [note, setNote] = useState({ kind: 'nota', text: '' })
  const [pay, setPay] = useState({ type: 'ingreso', amount: '', date: toISODate(new Date()), method: 'transferencia', description: '' })
  const [addMember, setAddMember] = useState({ user: '', lead: false })
  const [editing, setEditing] = useState(false)
  const today = toISODate(new Date())

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EditValues>()

  const run = async (fn: Parameters<typeof mutate>[0], after: () => void, ok?: string) => {
    try { await mutate(fn); after(); if (ok) toast.show(ok, 'success') } catch (e) { toast.show((e as Error).message, 'error') }
  }

  if (project.error) return <ErrorState message={project.error} onRetry={project.reload} />
  if (!project.data) return <Skeleton height={48} lines={5} />
  const p = project.data
  const b = balance.data
  const margin = b ? marginOf(b) : null
  const canEditProject = can('proyectos.editar')
  const canManageTeam = canEditProject && can('proyectos.administrar')
  const sorted = sortTasks(tasks.data ?? [], today)
  const prog = progressOf(tasks.data ?? [])
  const overdue = (tasks.data ?? []).filter((t) => isOverdue(t, today)).length
  const late = activeProjectStatuses.includes(p.status) && !!p.due_date && p.due_date < today
  const memberIds = new Set((members.data ?? []).map((m) => m.user_id))
  const lead = (members.data ?? []).find((m) => m.is_lead)

  const changeStatus = (status: string) => run(async (sb) => {
    const r = await sb.from('projects').update({ status }).eq('id', id).select('id')
    return r.data && !r.data.length ? { data: null, error: { message: 'No se cambió: no tienes permiso sobre este proyecto.' } } : r
  }, () => { project.reload(); acts.reload() }, 'Estado actualizado')

  const openEdit = () => {
    reset({ name: p.name, start_date: p.start_date ?? '', due_date: p.due_date ?? '', site_url: p.site_url ?? '', repo_url: p.repo_url ?? '', notes: p.notes ?? '', agreed_amount: String(b?.agreed_amount ?? 0) })
    setEditing(true)
  }
  const saveEdit = async (v: EditValues) => {
    if (v.start_date && v.due_date && v.due_date < v.start_date) { toast.show('La entrega no puede ser anterior al inicio', 'error'); return }
    try {
      const r = await mutate<{ id: string }[]>((sb) => sb.from('projects').update({
        name: v.name.trim(), start_date: v.start_date || null, due_date: v.due_date || null,
        site_url: v.site_url.trim() || null, repo_url: v.repo_url.trim() || null, notes: v.notes.trim() || null,
      }).eq('id', id).select('id'))
      if (!r?.length) throw new Error('No se guardó: no tienes permiso sobre este proyecto.')
      if (money && Number(v.agreed_amount) !== Number(b?.agreed_amount ?? 0)) {
        await mutate((sb) => sb.from('project_financials').upsert({ project_id: id, agreed_amount: Number(v.agreed_amount) || 0 }).select('project_id'))
      }
      toast.show('Proyecto actualizado', 'success'); setEditing(false); project.reload(); balance.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const quickTask = () => {
    if (!newTask.trim()) return
    void run((sb) => sb.from('project_tasks').insert({ project_id: id, title: newTask.trim().slice(0, 200), assignee_id: memberIds.has(me) ? me : null }),
      () => { setNewTask(''); tasks.reload(); members.reload() })
  }
  const toggleTask = (t: TaskRow, done: boolean) => run((sb) => sb.from('project_tasks').update({ status: done ? 'completada' : 'pendiente' }).eq('id', t.id),
    () => { tasks.reload(); acts.reload() })
  const saveTask = async (v: TaskValues) => {
    if (!task) return
    if (!can('tareas.editar')) { setTask(null); return }
    try {
      const r = await mutate<{ id: string }[]>((sb) => sb.from('project_tasks').update(taskPayload({ ...v, project_id: id })).eq('id', task.id).select('id'))
      if (!r?.length) throw new Error('No se guardó: no tienes permiso sobre esta tarea.')
      toast.show('Tarea guardada', 'success'); setTask(null); tasks.reload(); members.reload(); acts.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const deleteTask = () => task && run((sb) => sb.from('project_tasks').delete().eq('id', task.id), () => { setTask(null); tasks.reload() }, 'Tarea eliminada')

  const addToTeam = () => addMember.user && run((sb) => sb.rpc('set_project_member', { p_project: id, p_user: addMember.user, p_lead: addMember.lead }),
    () => { setAddMember({ user: '', lead: false }); members.reload(); acts.reload() }, 'Equipo actualizado')
  const makeLead = (user: string) => run((sb) => sb.rpc('set_project_member', { p_project: id, p_user: user, p_lead: true }), () => { members.reload(); acts.reload() }, 'Responsable actualizado')
  const removeFromTeam = (user: string) => run((sb) => sb.rpc('remove_project_member', { p_project: id, p_user: user }), () => members.reload(), 'Quitado del equipo')

  const addNote = () => note.text.trim() && run((sb) => sb.from('project_activities').insert({ project_id: id, kind: note.kind, description: note.text.trim().slice(0, 2000) }),
    () => { setNote({ kind: 'nota', text: '' }); acts.reload() })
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
    <AdminPage title={p.name} description={`${p.clients?.name ? `Cliente: ${p.clients.name}` : 'Proyecto'}${p.due_date ? ` · Entrega: ${formatDate(p.due_date)}` : ''}`}
      actions={<>
        <Button to="/admin/proyectos" variant="ghost" iconLeft={<ArrowLeft size={18} />}>Proyectos</Button>
        {canEditProject && <Button variant="outline" iconLeft={<Pencil size={16} />} onClick={openEdit}>Editar</Button>}
      </>}>
      <div className="cluster">
        <StatusBadge map={projectStatus} value={p.status} />
        {late && <Badge tone="danger">Atrasado</Badge>}
        {lead && <span className="adm-muted">Responsable: <strong>{nameOf(lead.user_id)}</strong></span>}
        {can('crm.ver') && <Button size="sm" variant="ghost" to={`/admin/clientes/${p.client_id}`}>Ver cliente</Button>}
        {can('cotizaciones.ver') && <Button size="sm" variant="ghost" to={`/admin/cotizaciones?proyecto=${id}`}>Cotizaciones</Button>}
      </div>

      <div className="adm-stats">
        {money && b && <>
          <StatCard label="Acordado" value={formatDOP(Number(b.agreed_amount))} />
          <StatCard label="Cobrado" value={formatDOP(Number(b.paid))} tone="success" />
          <StatCard label="Pendiente por cobrar" value={formatDOP(pendingOf(b))} hint="No es ingreso hasta que se cobra" tone="warning" />
          {can('finanzas.ver') && <StatCard label="Gastos del proyecto" value={formatDOP(Number(b.expenses))} hint={margin !== null ? `Margen sobre lo cobrado: ${margin} %` : undefined} />}
        </>}
        {can('tareas.ver') && <StatCard label="Avance" value={prog.percent == null ? '—' : `${prog.percent} %`} hint={`${prog.done} de ${prog.total} tareas completadas`} tone={prog.percent === 100 ? 'success' : undefined} />}
        {can('tareas.ver') && <StatCard label="Tareas vencidas" value={overdue} tone={overdue ? 'danger' : undefined} />}
      </div>

      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="p-estado">
          <h2 id="p-estado">Estado y datos</h2>
          {canEditProject && <Select label="Cambiar estado" className="adm-filter" options={toOptions(projectStatus)} value={p.status} onChange={(e) => void changeStatus(e.target.value)} />}
          <dl className="adm-dl">
            <div><dt>Inicio</dt><dd>{p.start_date ? formatDate(p.start_date) : '—'}</dd></div>
            <div><dt>Entrega estimada</dt><dd className={late ? 'adm-neg' : undefined}>{p.due_date ? formatDate(p.due_date) : '—'}</dd></div>
            {p.site_url && <div><dt>Sitio</dt><dd><a href={p.site_url} target="_blank" rel="noopener noreferrer">{p.site_url} ↗</a></dd></div>}
            {p.repo_url && <div><dt>Repositorio</dt><dd><a href={p.repo_url} target="_blank" rel="noopener noreferrer">{p.repo_url} ↗</a></dd></div>}
          </dl>
          {p.notes && <p className="adm-muted adm-prewrap">{p.notes}</p>}
        </section>

        <section className="adm-panel" aria-labelledby="p-equipo">
          <h2 id="p-equipo">Equipo</h2>
          <ul className="adm-list">
            {(members.data ?? []).sort((a, b) => Number(b.is_lead) - Number(a.is_lead)).map((m) => (
              <li key={m.user_id}>
                <span>{nameOf(m.user_id)}{m.user_id === me && <small className="adm-muted"> (tú)</small>} {m.is_lead && <Badge tone="accent"><Crown size={12} aria-hidden="true" /> Responsable</Badge>}</span>
                {canManageTeam && (
                  <span className="cluster">
                    {!m.is_lead && <button type="button" className="icon-btn" onClick={() => void makeLead(m.user_id)} aria-label={`Hacer responsable a ${nameOf(m.user_id)}`} title="Hacer responsable"><Crown size={16} /></button>}
                    <button type="button" className="icon-btn" onClick={() => void removeFromTeam(m.user_id)} aria-label={`Quitar a ${nameOf(m.user_id)} del equipo`} title="Quitar del equipo"><UserMinus size={16} /></button>
                  </span>
                )}
              </li>
            ))}
            {members.data?.length === 0 && <li className="adm-muted">Nadie asignado todavía.</li>}
          </ul>
          {canManageTeam && (
            <div className="adm-inline-form">
              <Select label="Añadir al equipo" placeholder="Elige a alguien" options={team.filter((t) => !memberIds.has(t.id)).map((t) => ({ value: t.id, label: t.name }))}
                value={addMember.user} onChange={(e) => setAddMember({ ...addMember, user: e.target.value })} />
              <Checkbox label="Responsable" checked={addMember.lead} onChange={(e) => setAddMember({ ...addMember, lead: e.target.checked })} />
              <Button onClick={() => void addToTeam()} disabled={!addMember.user}>Añadir</Button>
            </div>
          )}
          <p className="adm-muted">Un desarrollador solo ve los proyectos de su equipo. Asignarle una tarea lo añade.</p>
        </section>

        {can('tareas.ver') && (
          <section className="adm-panel adm-panel--wide" aria-labelledby="p-tareas">
            <h2 id="p-tareas">Tareas <small className="adm-muted">({prog.done}/{prog.total})</small> <Link className="adm-muted" to={`/admin/tareas?proyecto=${id}&de=`}>Ver en el tablero</Link></h2>
            <ul className="adm-tasklist">
              {sorted.map((t) => {
                const overdueTask = isOverdue(t, today)
                return (
                  <li key={t.id} className={t.status === 'completada' ? 'is-done' : overdueTask ? 'is-late' : undefined}>
                    <input type="checkbox" checked={t.status === 'completada'} disabled={!can('tareas.editar')} onChange={(e) => void toggleTask(t, e.target.checked)} aria-label={`Completar «${t.title}»`} />
                    <button type="button" className="adm-tasklist__title" onClick={() => setTask(t)}>{t.title}</button>
                    <span className="adm-tasklist__meta">
                      {t.status !== 'completada' && t.status !== 'pendiente' && <StatusBadge map={taskStatus} value={t.status} />}
                      {['alta', 'urgente'].includes(t.priority) && t.status !== 'completada' && <StatusBadge map={taskPriority} value={t.priority} />}
                      <small className="adm-muted">{nameOf(t.assignee_id)}</small>
                      {t.due_date && <small className={overdueTask ? 'adm-neg' : 'adm-muted'}><CalendarClock size={12} aria-hidden="true" /> {formatDate(t.due_date)}</small>}
                    </span>
                  </li>
                )
              })}
              {tasks.data?.length === 0 && <li className="adm-muted">Sin tareas todavía.</li>}
            </ul>
            {can('tareas.crear') && (
              <form className="adm-inline-form" onSubmit={(e) => { e.preventDefault(); quickTask() }}>
                <Input label="Nueva tarea" value={newTask} onChange={(e) => setNewTask(e.target.value)} maxLength={200} hint="Enter para añadir. Ábrela para asignarla, ponerle fecha o prioridad." />
                <Button type="submit" iconLeft={<Plus size={16} />} disabled={!newTask.trim()}>Añadir</Button>
              </form>
            )}
          </section>
        )}

        {can('finanzas.ver') && (
          <section className="adm-panel" aria-labelledby="p-pagos">
            <h2 id="p-pagos">Pagos y gastos</h2>
            {can('finanzas.crear') && (
              <form className="adm-form__grid" onSubmit={(e) => { e.preventDefault(); addPayment() }}>
                <Select label="Tipo" options={[{ value: 'ingreso', label: 'Pago recibido (ingreso)' }, { value: 'gasto', label: 'Gasto del proyecto' }]} value={pay.type} onChange={(e) => setPay({ ...pay, type: e.target.value })} />
                <Input label="Monto (RD$)" type="number" min={0} step="any" inputMode="decimal" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                <Input label="Fecha" type="date" required value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} />
                <Select label="Método" options={toOptions(transactionMethods)} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} />
                <Input label="Concepto" className="adm-form__full" value={pay.description} maxLength={200} onChange={(e) => setPay({ ...pay, description: e.target.value })} />
                <div className="adm-form__full"><Button type="submit">Registrar</Button></div>
              </form>
            )}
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
        )}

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
          {(can('proyectos.editar') || can('tareas.editar')) && (
            <form className="adm-inline-form adm-inline-form--stack" onSubmit={(e) => { e.preventDefault(); addNote() }}>
              <Select label="Tipo" options={[{ value: 'nota', label: 'Nota' }, { value: 'reunion', label: 'Reunión' }, { value: 'entrega', label: 'Entrega' }]} value={note.kind} onChange={(e) => setNote({ ...note, kind: e.target.value })} />
              <Textarea label="Qué pasó" rows={2} value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} maxLength={2000} />
              <Button type="submit" disabled={!note.text.trim()}>Guardar en la bitácora</Button>
            </form>
          )}
          <ol className="adm-timeline">
            {(acts.data ?? []).map((a) => (
              <li key={a.id}><span className="adm-muted">{new Date(a.created_at).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })} · {kindLabels[a.kind] ?? a.kind}{a.created_by ? ` · ${nameOf(a.created_by)}` : ''}</span><p className="adm-prewrap">{readable(a.kind, a.description)}</p></li>
            ))}
            {acts.data?.length === 0 && <li className="adm-muted">Sin actividad todavía.</li>}
          </ol>
        </section>
      </div>

      <Modal open={task !== null} onClose={() => setTask(null)} title="Tarea" size="lg">
        {task && <TaskForm initial={task} team={team} onSubmit={saveTask} onCancel={() => setTask(null)}
          onDelete={can('tareas.eliminar') ? () => void deleteTask() : undefined} submitLabel={can('tareas.editar') ? 'Guardar tarea' : 'Cerrar'} />}
      </Modal>

      <Modal open={editing} onClose={() => setEditing(false)} title="Editar proyecto" size="lg">
        <form className="adm-form" onSubmit={handleSubmit(saveEdit)} noValidate>
          <div className="adm-form__grid">
            <Input label="Nombre" className="adm-form__full" required error={errors.name?.message} {...register('name', { required: 'Obligatorio', minLength: { value: 2, message: 'Mínimo 2 caracteres' }, maxLength: { value: 160, message: 'Máximo 160' } })} />
            <Input label="Inicio" type="date" {...register('start_date')} />
            <Input label="Entrega estimada" type="date" {...register('due_date')} />
            <Input label="Sitio publicado" type="url" placeholder="https://" {...register('site_url', { maxLength: 300 })} />
            <Input label="Repositorio" type="url" placeholder="https://github.com/…" {...register('repo_url', { maxLength: 300 })} />
            {money && <Input label="Monto acordado (RD$)" type="number" min={0} step="any" {...register('agreed_amount', { min: { value: 0, message: 'No puede ser negativo' } })} error={errors.agreed_amount?.message} hint="Solo lo ven administración, comercial y finanzas." />}
            <Textarea label="Notas" className="adm-form__full" rows={4} {...register('notes', { maxLength: 4000 })} />
          </div>
          <div className="adm-form__actions">
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
            <Button type="submit" loading={isSubmitting}>Guardar</Button>
          </div>
        </form>
      </Modal>
    </AdminPage>
  )
}
