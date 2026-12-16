import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { ArrowLeft, Ban, Banknote, FileCheck2, MessageCircle, Plus, Printer, Trash2 } from 'lucide-react'
import { Button, ErrorState, Input, Modal, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { waLink } from '@/services/whatsapp'
import { AdminPage, StatCard, StatusBadge } from '../components/AdminPage'
import { InvoiceDocument, type DocInvoice } from '../components/InvoiceDocument'
import { quoteCode, type DocBusiness } from '../components/QuoteDocument'
import { mutate, useQuery } from '../lib/data'
import { computeQuote, round2 } from '../lib/quoteMath'
import { invoiceCode } from '../lib/invoices'
import { invoiceKinds, invoicePaymentStatus, toOptions, transactionMethods } from '../lib/labels'
import { useAuth } from '../auth/AuthProvider'

interface Invoice extends DocInvoice {
  id: string; kind: string; client_id: string; project_id: string | null; quotation_id: string | null
  issued_at: string | null; voided_at: string | null
  clients: DocInvoice['clients']
  projects: { name: string } | null
  quotations: { number: number } | null
}
interface Summary { total: number; paid: number; balance: number; payment_status: string; days_overdue: number }
interface Payment { id: string; amount: number; date: string; method: string | null; reference: string | null; description: string | null; voided_at: string | null; void_reason: string | null }
interface Item { description: string; quantity: string; unit_price: string; taxable: boolean; unit: string }
interface Values { title: string; issue_date: string; due_date: string; project_id: string; tax_rate: string; discount: string; notes: string; terms: string; items: Item[] }

const toWa = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }
const emptyItem = (): Item => ({ description: '', quantity: '1', unit_price: '0', taxable: true, unit: '' })

export function InvoiceEditorPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = useAuth()
  const inv = useQuery<Invoice>((sb) => sb.from('invoices').select('*, clients(name, business_name, phone, email, rnc, address), projects(name), quotations(number), invoice_items(description, quantity, unit_price, sort_order, taxable, unit)').eq('id', id).single(), [id])
  const sum = useQuery<Summary>((sb) => sb.from('invoice_summary').select('total, paid, balance, payment_status, days_overdue').eq('invoice_id', id).single(), [id])
  const payments = useQuery<Payment[]>((sb) => sb.from('transactions').select('id, amount, date, method, reference, description, voided_at, void_reason').eq('invoice_id', id).order('date', { ascending: false }).order('created_at', { ascending: false }), [id])
  const biz = useQuery<DocBusiness>((sb) => sb.from('settings').select('business_name, owner_name, whatsapp, email, address, payment_info').eq('id', 1).maybeSingle(), [])
  const clientId = inv.data?.client_id
  const projects = useQuery<{ id: string; name: string }[]>((sb) => (clientId ? sb.from('projects').select('id, name').eq('client_id', clientId).order('created_at', { ascending: false }) : Promise.resolve({ data: [], error: null })), [clientId])

  const [busy, setBusy] = useState<string | null>(null)
  const [confirmIssue, setConfirmIssue] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [voiding, setVoiding] = useState<{ kind: 'invoice' } | { kind: 'payment'; payment: Payment } | null>(null)
  const [reason, setReason] = useState('')
  const [pay, setPay] = useState({ amount: '', date: toISODate(new Date()), method: 'transferencia', reference: '' })

  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<Values>({
    defaultValues: { title: '', issue_date: '', due_date: '', project_id: '', tax_rate: '18', discount: '0', notes: '', terms: '', items: [] },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const items = useWatch({ control, name: 'items' })
  const [discount, taxRate] = useWatch({ control, name: ['discount', 'tax_rate'] })
  const t = computeQuote(items ?? [], discount, taxRate, 0)

  useEffect(() => {
    const d = inv.data
    if (!d) return
    reset({
      title: d.title, issue_date: d.issue_date, due_date: d.due_date, project_id: d.project_id ?? '', tax_rate: String(d.tax_rate ?? 18),
      discount: String(d.discount ?? 0), notes: d.notes ?? '', terms: d.terms ?? '',
      items: [...d.invoice_items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((i) => ({
        description: i.description, quantity: String(i.quantity), unit_price: String(i.unit_price), taxable: i.taxable !== false, unit: i.unit ?? '',
      })),
    })
  }, [inv.data, reset])

  if (inv.error) return <ErrorState message={inv.error} onRetry={inv.reload} />
  if (!inv.data) return <Skeleton height={48} lines={6} />
  const d = inv.data
  const s = sum.data
  const draft = d.status === 'borrador'
  const issued = d.status === 'emitida'
  const editable = draft && can('facturacion.editar')
  const activePayments = (payments.data ?? []).filter((p) => !p.voided_at)
  const balance = Number(s?.balance ?? 0)
  const canPay = issued && balance > 0 && (can('facturacion.crear') || can('finanzas.crear'))
  const code = draft ? 'Borrador' : invoiceCode(d.number)
  const reloadAll = () => { inv.reload(); sum.reload(); payments.reload() }

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try { await fn() } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(null) }
  }

  const save = async (v: Values) => {
    if (v.due_date < v.issue_date) { toast.show('El vencimiento no puede ser anterior a la fecha de la factura', 'error'); return }
    const payloadItems = v.items.filter((i) => i.description.trim()).map((i) => ({
      description: i.description.trim().slice(0, 300), quantity: Number(i.quantity) || 1, unit_price: Number(i.unit_price) || 0, taxable: i.taxable, unit: i.unit || null,
    }))
    if (payloadItems.length === 0) { toast.show('Añade al menos una partida', 'error'); return }
    try {
      await mutate((sb) => sb.rpc('save_invoice', {
        p_id: id,
        p_invoice: { title: v.title.trim(), issue_date: v.issue_date, due_date: v.due_date, project_id: v.project_id || '', tax_rate: Number(v.tax_rate) || 0, discount: Number(v.discount) || 0, notes: v.notes.trim(), terms: v.terms.trim() },
        p_items: payloadItems,
      }))
      toast.show('Borrador guardado', 'success'); reloadAll()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const issue = () => run('issue', async () => {
    await mutate((sb) => sb.rpc('issue_invoice', { p_id: id }))
    setConfirmIssue(false); toast.show('Factura emitida', 'success'); reloadAll()
  })
  const removeDraft = () => run('delete', async () => {
    const rows = await mutate<{ id: string }[]>((sb) => sb.from('invoices').delete().eq('id', id).select('id'))
    if (!rows?.length) throw new Error('No se pudo eliminar: tu usuario no tiene permiso.')
    toast.show('Borrador eliminado', 'success'); navigate('/admin/facturas')
  })
  const confirmVoid = () => run('void', async () => {
    if (reason.trim().length < 3) throw new Error('Escribe el motivo de la anulación')
    if (voiding?.kind === 'invoice') await mutate((sb) => sb.rpc('void_invoice', { p_id: id, p_reason: reason.trim() }))
    else if (voiding?.kind === 'payment') await mutate((sb) => sb.rpc('void_transaction', { p_id: voiding.payment.id, p_reason: reason.trim() }))
    toast.show(voiding?.kind === 'invoice' ? 'Factura anulada' : 'Pago anulado', 'success')
    setVoiding(null); setReason(''); reloadAll()
  })
  const registerPayment = () => run('pay', async () => {
    const amount = round2(Number(pay.amount))
    if (!(amount > 0)) throw new Error('El monto debe ser mayor que 0')
    if (amount > balance) throw new Error(`El pago supera el saldo (${formatDOP(balance)})`)
    const rows = await mutate<{ id: string }[]>((sb) => sb.from('transactions').insert({
      type: 'ingreso', amount, date: pay.date, method: pay.method, reference: pay.reference.trim() || null, invoice_id: id,
      category: d.kind === 'manual' ? 'facturación' : 'proyecto', description: `Pago de ${code} · ${d.title}`.slice(0, 300),
    }).select('id'))
    if (!rows?.length) throw new Error('No se registró el pago: tu usuario no tiene permiso.')
    setPay((p) => ({ ...p, amount: '', reference: '' })); toast.show('Pago registrado', 'success'); reloadAll()
  })

  const firstName = d.clients?.name?.split(' ')[0] ?? ''
  const message = [
    `Hola ${firstName}, te comparto la factura ${code} «${d.title}» por ${formatDOP(Number(s?.total ?? 0))}.`,
    Number(s?.paid ?? 0) > 0 ? `Pagado: ${formatDOP(Number(s?.paid))}. Saldo pendiente: ${formatDOP(balance)}.` : `Vence el ${formatDate(d.due_date)}.`,
    biz.data?.payment_info ? `\nDatos de pago:\n${biz.data.payment_info}` : '',
  ].filter(Boolean).join(' ')

  const header = (
    <div className="cluster">
      {s && <StatusBadge map={invoicePaymentStatus} value={s.payment_status} />}
      {d.kind !== 'manual' && <span className="adm-muted">{invoiceKinds[d.kind]}</span>}
      <Button size="sm" variant="ghost" to={`/admin/clientes/${d.client_id}`}>Ver cliente</Button>
      {d.quotation_id && d.quotations && can('cotizaciones.ver') && <Button size="sm" variant="ghost" to={`/admin/cotizaciones/${d.quotation_id}`}>Cotización {quoteCode(d.quotations.number)}</Button>}
      {d.project_id && can('proyectos.ver') && <Button size="sm" variant="ghost" to={`/admin/proyectos/${d.project_id}`}>Proyecto</Button>}
    </div>
  )

  return (
    <AdminPage title={`${code} · ${d.title}`} description={`Cliente: ${d.clients?.name ?? '—'}${d.projects ? ` · Proyecto: ${d.projects.name}` : ''}`}
      actions={<>
        <Button to="/admin/facturas" variant="ghost" iconLeft={<ArrowLeft size={18} />}>Facturas</Button>
        <Button to={`/admin/facturas/${id}/imprimir`} variant="outline" iconLeft={<Printer size={18} />}>{isDirty ? 'Guarda antes de imprimir' : 'Imprimir / PDF'}</Button>
      </>}>
      {header}

      {draft ? (
        <form className="adm-form" onSubmit={handleSubmit(save)} noValidate>
          <aside className="adm-note" role="status">
            <p><strong>Borrador.</strong> Revisa las partidas y emítela. Una vez emitida no se modifica: para corregirla se anula y se crea otra.</p>
            {editable && (
              <div className="cluster">
                <Button type="button" iconLeft={<FileCheck2 size={18} />} disabled={isDirty || fields.length === 0} onClick={() => setConfirmIssue(true)}>Emitir factura</Button>
                {isDirty && <span className="adm-muted">Guarda los cambios para poder emitirla.</span>}
                {can('facturacion.eliminar') && <Button type="button" variant="ghost" iconLeft={<Trash2 size={16} />} onClick={() => setConfirmDelete(true)}>Eliminar borrador</Button>}
              </div>
            )}
          </aside>
          <fieldset className="adm-fieldset" disabled={!editable}>
            <section className="adm-panel">
              <div className="adm-form__grid">
                <Input label="Concepto" className="adm-form__full" required error={errors.title?.message} {...register('title', { required: 'Obligatorio', maxLength: { value: 160, message: 'Máximo 160 caracteres' } })} />
                <Input label="Fecha" type="date" required {...register('issue_date', { required: 'Obligatorio' })} />
                <Input label="Vence" type="date" required {...register('due_date', { required: 'Obligatorio' })} />
                <Select label="Proyecto" placeholder="Sin proyecto" options={(projects.data ?? []).map((p) => ({ value: p.id, label: p.name }))} {...register('project_id')} />
              </div>
            </section>

            <section className="adm-panel" aria-labelledby="i-items">
              <h2 id="i-items">Partidas</h2>
              <div className="adm-items">
                {fields.map((f, i) => {
                  const it = items?.[i]
                  return (
                    <div key={f.id} className="adm-items__row">
                      <Input label="Descripción" {...register(`items.${i}.description`, { required: 'Describe la partida', maxLength: 300 })} error={errors.items?.[i]?.description?.message} />
                      <Input label="Cant." type="number" min={0.01} step="any" {...register(`items.${i}.quantity`, { required: true, min: 0.01 })} />
                      <Input label="Precio unitario" type="number" min={0} step="any" {...register(`items.${i}.unit_price`, { required: true, min: 0 })} />
                      <label className="adm-check adm-items__tax"><input type="checkbox" {...register(`items.${i}.taxable`)} /> ITBIS</label>
                      <p className="adm-items__sum">{formatDOP((Number(it?.quantity) || 0) * (Number(it?.unit_price) || 0))}</p>
                      <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Quitar partida ${i + 1}`}><Trash2 size={16} /></button>
                    </div>
                  )
                })}
                {fields.length === 0 && <p className="adm-muted">Sin partidas todavía.</p>}
              </div>
              {editable && <Button type="button" variant="outline" size="sm" iconLeft={<Plus size={16} />} onClick={() => append(emptyItem())}>Añadir partida</Button>}

              <div className="adm-quote-sum">
                <div className="adm-form__grid adm-quote-sum__inputs">
                  <Input label="Descuento (RD$)" type="number" min={0} step="any" {...register('discount', { min: { value: 0, message: 'No puede ser negativo' } })} error={errors.discount?.message} />
                  <Input label="ITBIS (%)" type="number" min={0} max={100} step="any" {...register('tax_rate', { min: 0, max: 100 })} />
                </div>
                <dl className="adm-totals">
                  <div><dt>Subtotal</dt><dd>{formatDOP(t.subtotal)}</dd></div>
                  {t.discount > 0 && <div><dt>Descuento</dt><dd>− {formatDOP(t.discount)}</dd></div>}
                  <div><dt>ITBIS {Number(taxRate) || 0} % <small className="adm-muted">sobre {formatDOP(t.taxableBase)}</small></dt><dd>{formatDOP(t.tax)}</dd></div>
                  <div className="is-total"><dt>Total</dt><dd>{formatDOP(t.total)}</dd></div>
                </dl>
              </div>
            </section>

            <section className="adm-panel">
              <div className="adm-form__grid">
                <Textarea label="Notas para el cliente" className="adm-form__full" rows={3} {...register('notes', { maxLength: 2000 })} />
                <Textarea label="Términos" className="adm-form__full" rows={3} {...register('terms', { maxLength: 4000 })} hint="Se rellenan desde Configuración al crear la factura." />
              </div>
            </section>
          </fieldset>
          {editable && <div className="adm-form__actions"><Button type="submit" loading={isSubmitting}>Guardar borrador</Button></div>}
        </form>
      ) : (
        <>
          {d.status === 'anulada' && (
            <aside className="adm-note adm-note--danger" role="status">
              <p><strong>Factura anulada</strong>{d.voided_at && ` el ${formatDate(d.voided_at.slice(0, 10))}`}. Motivo: {d.void_reason}. Se conserva en el historial y no cuenta como deuda ni como facturado.</p>
            </aside>
          )}
          {s && issued && (
            <div className="adm-stats">
              <StatCard label="Total" value={formatDOP(Number(s.total))} />
              <StatCard label="Pagado" value={formatDOP(Number(s.paid))} tone="success" />
              <StatCard label="Saldo pendiente" value={formatDOP(balance)} tone={balance > 0 ? 'warning' : 'success'} hint={s.days_overdue > 0 ? `Vencida hace ${s.days_overdue} días` : `Vence el ${formatDate(d.due_date)}`} />
            </div>
          )}

          <div className="adm-grid-2">
            <section className="adm-panel" aria-labelledby="i-pagos">
              <h2 id="i-pagos"><Banknote size={18} aria-hidden="true" /> Pagos</h2>
              {canPay && (
                <div className="adm-pay-form">
                  <Input label="Monto (RD$)" type="number" min={0.01} max={balance} step="any" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} hint={`Saldo: ${formatDOP(balance)}`} />
                  <Input label="Fecha" type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} />
                  <Select label="Método" options={toOptions(transactionMethods)} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} />
                  <Input label="Referencia" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} hint="Nº de transferencia o recibo" maxLength={120} />
                  <div className="cluster">
                    <Button loading={busy === 'pay'} onClick={() => void registerPayment()}>Registrar pago</Button>
                    <Button variant="ghost" size="sm" onClick={() => setPay({ ...pay, amount: String(balance) })}>Saldo completo</Button>
                  </div>
                </div>
              )}
              {(payments.data ?? []).length === 0 ? <p className="adm-muted">{issued ? 'Aún no se ha registrado ningún pago.' : 'Sin pagos.'}</p> : (
                <ul className="adm-list adm-payments">
                  {(payments.data ?? []).map((p) => (
                    <li key={p.id} className={p.voided_at ? 'is-voided' : undefined}>
                      <span>
                        <strong>{formatDOP(Number(p.amount))}</strong> · {formatDate(p.date)}{p.method && ` · ${transactionMethods[p.method] ?? p.method}`}{p.reference && ` · Ref. ${p.reference}`}
                        {p.voided_at && <small className="adm-muted"><br />Anulado: {p.void_reason}</small>}
                      </span>
                      {!p.voided_at && can('finanzas.editar') && <Button size="sm" variant="ghost" onClick={() => { setReason(''); setVoiding({ kind: 'payment', payment: p }) }}>Anular</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="adm-panel" aria-labelledby="i-acciones">
              <h2 id="i-acciones">Enviar y gestionar</h2>
              {issued && (
                <div className="cluster">
                  {d.clients?.phone
                    ? <Button variant="whatsapp" href={waLink(message, toWa(d.clients.phone))} external iconLeft={<MessageCircle size={16} />}>{balance > 0 && Number(s?.paid ?? 0) > 0 ? 'Recordar saldo por WhatsApp' : 'Enviar por WhatsApp'}</Button>
                    : <p className="adm-muted">El cliente no tiene teléfono: añádelo en su ficha para enviarla por WhatsApp.</p>}
                </div>
              )}
              <p className="adm-muted">Para enviarla como PDF: «Imprimir / PDF» → «Guardar como PDF» y adjúntala.</p>
              {issued && can('facturacion.aprobar') && (
                activePayments.length > 0
                  ? <p className="adm-muted">Para anular esta factura, anula primero sus pagos.</p>
                  : <Button variant="outline" iconLeft={<Ban size={16} />} onClick={() => { setReason(''); setVoiding({ kind: 'invoice' }) }}>Anular factura</Button>
              )}
              {d.issued_at && <p className="adm-muted">Emitida el {new Date(d.issued_at).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
            </section>
          </div>

          <InvoiceDocument invoice={d} business={biz.data ?? null} paid={Number(s?.paid ?? 0)} />
        </>
      )}

      <Modal open={confirmIssue} onClose={() => setConfirmIssue(false)} title="¿Emitir la factura?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setConfirmIssue(false)}>Seguir editando</Button><Button loading={busy === 'issue'} onClick={() => void issue()}>Emitir por {formatDOP(t.total)}</Button></>}>
        <p>Recibirá su número definitivo y ya no podrá modificarse. Para corregirla después tendrás que anularla y crear otra.</p>
      </Modal>
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="¿Eliminar el borrador?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancelar</Button><Button variant="danger" loading={busy === 'delete'} onClick={() => void removeDraft()}>Eliminar borrador</Button></>}>
        <p>«{d.title}» todavía no se ha emitido, así que se puede eliminar.</p>
      </Modal>
      <Modal open={voiding !== null} onClose={() => setVoiding(null)} size="sm"
        title={voiding?.kind === 'invoice' ? `¿Anular ${code}?` : `¿Anular el pago de ${voiding?.kind === 'payment' ? formatDOP(Number(voiding.payment.amount)) : ''}?`}
        footer={<><Button variant="ghost" onClick={() => setVoiding(null)}>Cancelar</Button><Button variant="danger" loading={busy === 'void'} onClick={() => void confirmVoid()}>Anular</Button></>}>
        <p>{voiding?.kind === 'invoice'
          ? 'La factura se conserva en el historial marcada como anulada y deja de contar como deuda.'
          : 'El pago se conserva marcado como anulado y deja de contar como ingreso; el saldo de la factura vuelve a subir.'}</p>
        <Textarea label="Motivo" required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} hint="Queda registrado con tu usuario y la fecha." />
      </Modal>
    </AdminPage>
  )
}

