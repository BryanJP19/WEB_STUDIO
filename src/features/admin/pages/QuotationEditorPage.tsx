import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { ArrowLeft, BadgeCheck, Copy, FolderPlus, Link2, Mail, MessageCircle, Plus, Printer, Receipt, Trash2 } from 'lucide-react'
import { Badge, Button, ErrorState, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { waLink } from '@/services/whatsapp'
import { AdminPage, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { computeQuote, discountNeedsApproval } from '../lib/quoteMath'
import { editableQuotationStatuses, lockedQuotationStatuses, quotationStatus, serviceKinds, serviceUnits } from '../lib/labels'
import { stageMap } from '../lib/crm'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { quoteCode } from './QuotationsPage'

interface Item { service_id: string; description: string; quantity: string; unit_price: string; unit_cost: string; taxable: boolean; unit: string }
interface Values {
  title: string; status: string; issue_date: string; valid_until: string; discount: string; tax_rate: string; deposit_percent: string
  estimated_days: string; opportunity_id: string; notes: string; terms: string; items: Item[]
}
interface Quote {
  id: string; number: number; title: string; status: string; issue_date: string; valid_until: string; discount: number; notes: string | null; terms: string | null
  tax_rate: number; deposit_percent: number; estimated_days: number | null; public_token: string; viewed_at: string | null; responded_at: string | null
  response_name: string | null; response_note: string | null; discount_approved_by: string | null; discount_approved_at: string | null
  opportunity_id: string | null; project_id: string | null; client_id: string
  clients: { name: string; phone: string | null; email: string | null } | null
  quotation_items: { description: string; quantity: number; unit_price: number; sort_order: number; service_id: string | null; unit_cost: number; taxable: boolean; unit: string | null }[]
}
interface Service { id: string; name: string; kind: string; unit: string; base_price: number; internal_cost: number; taxable: boolean; price_is_from: boolean }

const toWa = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }
const unitShort: Record<string, string> = { mes: 'mes', pagina: 'pág.', hora: 'h', unidad: 'ud.' }
const emptyItem = (): Item => ({ service_id: '', description: '', quantity: '1', unit_price: '0', unit_cost: '0', taxable: true, unit: '' })

export function QuotationEditorPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = useAuth()
  const { nameOf } = useTeam()
  const q = useQuery<Quote>((sb) => sb.from('quotations').select('*, clients(name, phone, email), quotation_items(description, quantity, unit_price, sort_order, service_id, unit_cost, taxable, unit)').eq('id', id).single(), [id])
  const services = useQuery<Service[]>((sb) => sb.from('services').select('id, name, kind, unit, base_price, internal_cost, taxable, price_is_from').eq('active', true).order('sort_order'), [])
  const settings = useQuery<{ max_discount_percent: number }>((sb) => sb.from('settings').select('max_discount_percent').eq('id', 1).maybeSingle(), [])
  const clientId = q.data?.client_id
  const opps = useQuery<{ id: string; title: string; stage: string }[]>((sb) => (clientId ? sb.from('opportunities').select('id, title, stage').eq('client_id', clientId).order('updated_at', { ascending: false }) : Promise.resolve({ data: [], error: null })), [clientId])
  const [busy, setBusy] = useState<string | null>(null)
  const [pick, setPick] = useState('')

  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<Values>({
    defaultValues: { title: '', status: 'borrador', issue_date: '', valid_until: '', discount: '0', tax_rate: '18', deposit_percent: '50', estimated_days: '', opportunity_id: '', notes: '', terms: '', items: [] },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const items = useWatch({ control, name: 'items' })
  const [discount, taxRate, depositPct, status] = useWatch({ control, name: ['discount', 'tax_rate', 'deposit_percent', 'status'] })
  const t = computeQuote(items ?? [], discount, taxRate, depositPct)
  const canSeeCost = can('cotizaciones.aprobar') || can('finanzas.ver')
  const maxDiscount = Number(settings.data?.max_discount_percent ?? 10)

  useEffect(() => {
    const d = q.data
    if (!d) return
    reset({
      title: d.title, status: d.status, issue_date: d.issue_date, valid_until: d.valid_until, discount: String(d.discount ?? 0),
      tax_rate: String(d.tax_rate ?? 0), deposit_percent: String(d.deposit_percent ?? 50), estimated_days: d.estimated_days ? String(d.estimated_days) : '',
      opportunity_id: d.opportunity_id ?? '', notes: d.notes ?? '', terms: d.terms ?? '',
      items: [...d.quotation_items].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({
        service_id: i.service_id ?? '', description: i.description, quantity: String(i.quantity), unit_price: String(i.unit_price),
        unit_cost: String(i.unit_cost ?? 0), taxable: i.taxable !== false, unit: i.unit ?? '',
      })),
    })
  }, [q.data, reset])

  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />
  if (!q.data) return <Skeleton height={48} lines={6} />
  const d = q.data
  const locked = lockedQuotationStatuses.includes(d.status) || !can('cotizaciones.editar')
  const approved = !!d.discount_approved_at && Number(discount) <= Number(d.discount)
  const needsApproval = discountNeedsApproval(t.subtotal, t.discount, maxDiscount, approved)
  const shared = !['borrador', 'pendiente_revision'].includes(d.status)
  const publicUrl = `${window.location.origin}/cotizacion/${d.public_token}`
  const statusOptions = [...new Set([...editableQuotationStatuses, d.status])].map((s) => ({
    value: s, label: s === 'aceptada' && d.status !== 'aceptada' ? 'Aceptada (confirmada por otro medio)' : quotationStatus[s]?.label ?? s,
  }))

  const save = async (v: Values) => {
    if (v.valid_until < v.issue_date) { toast.show('La vigencia no puede ser anterior a la emisión', 'error'); return }
    const payloadItems = v.items.filter((i) => i.description.trim()).map((i) => ({
      description: i.description.trim().slice(0, 300), quantity: Number(i.quantity) || 1, unit_price: Number(i.unit_price) || 0,
      unit_cost: Number(i.unit_cost) || 0, taxable: i.taxable, unit: i.unit || null, service_id: i.service_id || null,
    }))
    if (payloadItems.length === 0) { toast.show('Añade al menos una partida', 'error'); return }
    try {
      // Cabecera y partidas en una transacción (save_quotation): la base aplica permisos y la regla de descuentos
      await mutate((sb) => sb.rpc('save_quotation', {
        p_id: id,
        p_quote: {
          title: v.title.trim(), status: v.status, issue_date: v.issue_date, valid_until: v.valid_until, discount: Number(v.discount) || 0,
          tax_rate: Number(v.tax_rate) || 0, deposit_percent: Number(v.deposit_percent) || 0, estimated_days: v.estimated_days || '',
          opportunity_id: v.opportunity_id || '', notes: v.notes.trim(), terms: v.terms.trim(),
        },
        p_items: payloadItems,
      }))
      toast.show('Cotización guardada', 'success')
      q.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try { await fn() } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(null) }
  }
  const approve = () => run('approve', async () => {
    await mutate((sb) => sb.rpc('approve_quotation_discount', { p_id: id }))
    toast.show('Descuento autorizado', 'success'); q.reload()
  })
  const duplicate = () => run('dup', async () => {
    const newId = await mutate<string>((sb) => sb.rpc('duplicate_quotation', { p_id: id }))
    toast.show('Se creó una copia en borrador', 'success'); if (newId) navigate(`/admin/cotizaciones/${newId}`)
  })
  const convert = () => run('convert', async () => {
    const projectId = await mutate<string>((sb) => sb.rpc('convert_quotation_to_project', { p_id: id }))
    toast.show('Proyecto creado a partir de la cotización', 'success'); if (projectId) navigate(`/admin/proyectos/${projectId}`)
  })
  const invoiceFrom = (kind: 'anticipo' | 'total' | 'resto') => run(`inv-${kind}`, async () => {
    const invId = await mutate<string>((sb) => sb.rpc('create_invoice_from_quotation', { p_quotation: id, p_kind: kind }))
    toast.show('Factura creada en borrador: revísala y emítela', 'success'); if (invId) navigate(`/admin/facturas/${invId}`)
  })
  const copyLink = () => run('copy', async () => {
    await navigator.clipboard.writeText(publicUrl)
    toast.show('Enlace copiado', 'success')
  })
  const addFromCatalog = (serviceId: string) => {
    const s = services.data?.find((x) => x.id === serviceId)
    if (!s) return
    append({ service_id: s.id, description: s.name, quantity: '1', unit_price: String(s.base_price), unit_cost: String(s.internal_cost ?? 0), taxable: s.taxable, unit: s.unit })
    setPick('')
  }

  const greeting = `Hola ${d.clients?.name?.split(' ')[0] ?? ''}, te comparto la cotización ${quoteCode(d.number)} «${d.title}» por ${formatDOP(t.total)}. Puedes verla y aceptarla aquí: ${publicUrl}`

  return (
    <AdminPage title={`${quoteCode(d.number)} · ${d.title}`} description={`Cliente: ${d.clients?.name ?? '—'}`}
      actions={<>
        <Button to="/admin/cotizaciones" variant="ghost" iconLeft={<ArrowLeft size={18} />}>Cotizaciones</Button>
        <Button to={`/admin/cotizaciones/${id}/imprimir`} variant="outline" iconLeft={<Printer size={18} />}>{isDirty ? 'Guarda antes de imprimir' : 'Imprimir / PDF'}</Button>
        {can('cotizaciones.crear') && <Button variant="outline" iconLeft={<Copy size={18} />} loading={busy === 'dup'} onClick={() => void duplicate()}>Duplicar</Button>}
      </>}>
      <div className="cluster"><StatusBadge map={quotationStatus} value={d.status} />{d.client_id && <Button size="sm" variant="ghost" to={`/admin/clientes/${d.client_id}`}>Ver cliente</Button>}</div>

      {locked && lockedQuotationStatuses.includes(d.status) && (
        <aside className="adm-note" role="status">
          <p><strong>Esta cotización está {quotationStatus[d.status]?.label.toLowerCase()}</strong> y ya no se modifica. Para cambiar algo, duplícala y envía la nueva versión.</p>
          <div className="cluster">
            {d.status === 'aceptada' && can('proyectos.crear') && <Button iconLeft={<FolderPlus size={18} />} loading={busy === 'convert'} onClick={() => void convert()}>Convertir en proyecto</Button>}
            {d.project_id && can('proyectos.ver') && <Button variant="outline" to={`/admin/proyectos/${d.project_id}`}>Ver proyecto</Button>}
          </div>
          {can('facturacion.crear') && (
            <div className="cluster">
              <span className="adm-muted"><Receipt size={16} aria-hidden="true" /> Facturar:</span>
              {Number(d.deposit_percent) > 0 && <Button size="sm" variant="outline" loading={busy === 'inv-anticipo'} onClick={() => void invoiceFrom('anticipo')}>Anticipo ({Number(d.deposit_percent)} %)</Button>}
              <Button size="sm" variant="outline" loading={busy === 'inv-total'} onClick={() => void invoiceFrom('total')}>Total</Button>
              <Button size="sm" variant="outline" loading={busy === 'inv-resto'} onClick={() => void invoiceFrom('resto')}>Saldo pendiente</Button>
              {can('facturacion.ver') && <Button size="sm" variant="ghost" to={`/admin/facturas?cliente=${d.client_id}`}>Ver facturas</Button>}
            </div>
          )}
        </aside>
      )}

      {shared && (
        <section className="adm-panel" aria-labelledby="q-share">
          <h2 id="q-share"><Link2 size={18} aria-hidden="true" /> Enlace para el cliente</h2>
          <p className="adm-muted">El cliente la ve sin crear cuenta y puede aceptarla o rechazarla mientras esté vigente. No ve costos ni márgenes.</p>
          <div className="adm-inline-form">
            <Input label="Enlace" value={publicUrl} readOnly onFocus={(e) => e.currentTarget.select()} />
            <Button variant="outline" iconLeft={<Copy size={16} />} loading={busy === 'copy'} onClick={() => void copyLink()}>Copiar</Button>
          </div>
          <div className="cluster">
            {d.clients?.phone && <Button variant="whatsapp" href={waLink(greeting, toWa(d.clients.phone))} external iconLeft={<MessageCircle size={16} />}>Enviar por WhatsApp</Button>}
            {d.clients?.email && <Button variant="outline" href={`mailto:${d.clients.email}?subject=${encodeURIComponent(`Cotización ${quoteCode(d.number)} · ${d.title}`)}&body=${encodeURIComponent(greeting)}`} external iconLeft={<Mail size={16} />}>Enviar por correo</Button>}
          </div>
          <dl className="adm-dl">
            <div><dt>Vista por el cliente</dt><dd>{d.viewed_at ? new Date(d.viewed_at).toLocaleString('es-DO') : 'Todavía no'}</dd></div>
            {d.responded_at && <div><dt>Respuesta</dt><dd><StatusBadge map={quotationStatus} value={['aceptada', 'convertida'].includes(d.status) ? 'aceptada' : d.status} /> {d.response_name} · {new Date(d.responded_at).toLocaleString('es-DO')}{d.response_note && <><br /><span className="adm-prewrap">«{d.response_note}»</span></>}</dd></div>}
          </dl>
        </section>
      )}

      <form className="adm-form" onSubmit={handleSubmit(save)} noValidate>
        <fieldset className="adm-fieldset" disabled={locked}>
          <section className="adm-panel">
            <div className="adm-form__grid">
              <Input label="Título" className="adm-form__full" required error={errors.title?.message} {...register('title', { required: 'Obligatorio', maxLength: 160 })} />
              <Select label="Estado" options={statusOptions} {...register('status')}
                hint={status === 'enviada' ? 'Activa el enlace para el cliente.' : status === 'pendiente_revision' ? 'Para que alguien con permiso autorice el descuento.' : undefined} />
              <Select label="Oportunidad" placeholder="Sin vincular" options={(opps.data ?? []).map((o) => ({ value: o.id, label: `${o.title} · ${stageMap[o.stage]?.label ?? o.stage}` }))} {...register('opportunity_id')}
                hint="Al aceptarse, la oportunidad se marca como ganada." />
              <Input label="Fecha de emisión" type="date" required {...register('issue_date', { required: 'Obligatorio' })} />
              <Input label="Válida hasta" type="date" required {...register('valid_until', { required: 'Obligatorio' })} />
              <Input label="Tiempo estimado (días)" type="number" min={1} max={365} {...register('estimated_days', { min: { value: 1, message: 'Mínimo 1' }, max: { value: 365, message: 'Máximo 365' } })} error={errors.estimated_days?.message} />
            </div>
          </section>

          <section className="adm-panel" aria-labelledby="q-items">
            <h2 id="q-items">Partidas</h2>
            <div className="adm-items">
              {fields.map((f, i) => {
                const it = items?.[i]
                return (
                  <div key={f.id} className={`adm-items__row${canSeeCost ? ' has-cost' : ''}`}>
                    <Input label="Descripción" {...register(`items.${i}.description`, { required: 'Describe la partida', maxLength: 300 })} error={errors.items?.[i]?.description?.message} />
                    <Input label={`Cant.${it?.unit && it.unit !== 'proyecto' ? ` (${unitShort[it.unit] ?? it.unit})` : ''}`} type="number" min={0.01} step="any" {...register(`items.${i}.quantity`, { required: true, min: 0.01 })} />
                    <Input label="Precio unitario" type="number" min={0} step="any" {...register(`items.${i}.unit_price`, { required: true, min: 0 })} />
                    {canSeeCost && <Input label="Costo (interno)" type="number" min={0} step="any" {...register(`items.${i}.unit_cost`, { min: 0 })} />}
                    <label className="adm-check adm-items__tax"><input type="checkbox" {...register(`items.${i}.taxable`)} /> ITBIS</label>
                    <p className="adm-items__sum">{formatDOP((Number(it?.quantity) || 0) * (Number(it?.unit_price) || 0))}</p>
                    <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Quitar partida ${i + 1}`}><Trash2 size={16} /></button>
                  </div>
                )
              })}
              {fields.length === 0 && <p className="adm-muted">Sin partidas. Añade servicios del catálogo o una partida libre.</p>}
            </div>
            {!locked && (
              <div className="adm-inline-form adm-catalog-pick">
                <label className="adm-inline-select">
                  <span className="adm-muted">Añadir del catálogo</span>
                  <select value={pick} onChange={(e) => addFromCatalog(e.target.value)}>
                    <option value="">Selecciona un servicio…</option>
                    {Object.entries(serviceKinds).map(([kind, label]) => {
                      const list = (services.data ?? []).filter((s) => s.kind === kind)
                      return list.length ? <optgroup key={kind} label={label}>{list.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.price_is_from ? 'desde ' : ''}{formatDOP(Number(s.base_price))}{s.unit !== 'proyecto' ? ` / ${serviceUnits[s.unit] ?? s.unit}` : ''}</option>)}</optgroup> : null
                    })}
                  </select>
                </label>
                <Button type="button" variant="outline" size="sm" iconLeft={<Plus size={16} />} onClick={() => append(emptyItem())}>Partida libre</Button>
              </div>
            )}

            <div className="adm-quote-sum">
              <div className="adm-form__grid adm-quote-sum__inputs">
                <Input label="Descuento (RD$)" type="number" min={0} step="any" {...register('discount', { min: { value: 0, message: 'No puede ser negativo' } })} error={errors.discount?.message}
                  hint={t.discountPercent != null && t.discount > 0 ? `${t.discountPercent} % del subtotal · máximo sin autorización: ${maxDiscount} %` : `Máximo sin autorización: ${maxDiscount} %`} />
                <Input label="ITBIS (%)" type="number" min={0} max={100} step="any" {...register('tax_rate', { min: 0, max: 100 })} />
                <Input label="Anticipo (%)" type="number" min={0} max={100} step="any" {...register('deposit_percent', { min: 0, max: 100 })} />
              </div>
              <dl className="adm-totals">
                <div><dt>Subtotal</dt><dd>{formatDOP(t.subtotal)}</dd></div>
                {t.discount > 0 && <div><dt>Descuento</dt><dd>− {formatDOP(t.discount)}</dd></div>}
                <div><dt>ITBIS {Number(taxRate) || 0} % <small className="adm-muted">sobre {formatDOP(t.taxableBase)}</small></dt><dd>{formatDOP(t.tax)}</dd></div>
                <div className="is-total"><dt>Total</dt><dd>{formatDOP(t.total)}</dd></div>
                <div><dt>Anticipo {Number(depositPct) || 0} %</dt><dd>{formatDOP(t.deposit)}</dd></div>
                <div><dt>Resto a la entrega</dt><dd>{formatDOP(t.balance)}</dd></div>
                {canSeeCost && <>
                  <div className="adm-totals__internal"><dt>Costo interno</dt><dd>{formatDOP(t.cost)}</dd></div>
                  <div><dt>Margen</dt><dd className={t.margin < 0 ? 'adm-neg' : 'adm-pos'}>{formatDOP(t.margin)}{t.marginPercent != null && ` · ${t.marginPercent} %`}</dd></div>
                </>}
              </dl>
            </div>

            {t.discount > 0 && (needsApproval ? (
              <div className="adm-pending" role="status">
                <p>El descuento ({t.discountPercent} %) supera el {maxDiscount} % permitido sin autorización. Guárdala como <strong>Pendiente de revisión</strong>; no se podrá enviar hasta que alguien con permiso lo autorice.</p>
                {can('cotizaciones.aprobar') && (isDirty
                  ? <p className="adm-muted">Guarda los cambios para poder autorizar el descuento.</p>
                  : <Button size="sm" iconLeft={<BadgeCheck size={16} />} loading={busy === 'approve'} onClick={() => void approve()}>Autorizar descuento</Button>)}
              </div>
            ) : approved && t.discountPercent != null && t.discountPercent > maxDiscount && (
              <p><Badge tone="success"><BadgeCheck size={12} aria-hidden="true" /> Descuento autorizado</Badge> <small className="adm-muted">por {nameOf(d.discount_approved_by)} · {formatDate(d.discount_approved_at!.slice(0, 10))}</small></p>
            ))}
          </section>

          <section className="adm-panel">
            <div className="adm-form__grid">
              <Textarea label="Notas para el cliente" className="adm-form__full" rows={3} {...register('notes', { maxLength: 4000 })} />
              <Textarea label="Términos y condiciones" className="adm-form__full" rows={4} {...register('terms', { maxLength: 4000 })} hint="Se rellenan desde Configuración al crear la cotización." />
            </div>
          </section>
        </fieldset>
        {!locked && <div className="adm-form__actions"><Button type="submit" loading={isSubmitting}>Guardar cotización</Button></div>}
      </form>
    </AdminPage>
  )
}
