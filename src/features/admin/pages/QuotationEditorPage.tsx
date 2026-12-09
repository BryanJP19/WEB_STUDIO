import { useEffect } from 'react'
import { useParams } from 'react-router'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { ArrowLeft, Plus, Printer, Trash2 } from 'lucide-react'
import { Button, ErrorState, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP } from '@/utils/format'
import { AdminPage } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { quoteTotals } from '../lib/finance'
import { quotationStatus, toOptions } from '../lib/labels'
import { quoteCode } from './QuotationsPage'

interface Item { description: string; quantity: string; unit_price: string }
interface Values { title: string; status: string; issue_date: string; valid_until: string; discount: string; notes: string; terms: string; items: Item[] }
interface Quote { id: string; number: number; title: string; status: string; issue_date: string; valid_until: string; discount: number; notes: string | null; terms: string | null; clients: { name: string } | null; quotation_items: { description: string; quantity: number; unit_price: number; sort_order: number }[] }

export function QuotationEditorPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const q = useQuery<Quote>((sb) => sb.from('quotations').select('*, clients(name), quotation_items(description, quantity, unit_price, sort_order)').eq('id', id).single(), [id])
  const services = useQuery<{ name: string; base_price: number }[]>((sb) => sb.from('services').select('name, base_price').eq('active', true).order('sort_order'), [])
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<Values>({
    defaultValues: { title: '', status: 'borrador', issue_date: '', valid_until: '', discount: '0', notes: '', terms: '', items: [] },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const items = useWatch({ control, name: 'items' })
  const discount = useWatch({ control, name: 'discount' })
  const t = quoteTotals(items ?? [], discount)

  useEffect(() => {
    const d = q.data
    if (!d) return
    reset({
      title: d.title, status: d.status, issue_date: d.issue_date, valid_until: d.valid_until, discount: String(d.discount ?? 0), notes: d.notes ?? '', terms: d.terms ?? '',
      items: [...d.quotation_items].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ description: i.description, quantity: String(i.quantity), unit_price: String(i.unit_price) })),
    })
  }, [q.data, reset])

  const save = async (v: Values) => {
    if (v.valid_until < v.issue_date) { toast.show('La vigencia no puede ser anterior a la emisión', 'error'); return }
    try {
      await mutate((sb) => sb.from('quotations').update({
        title: v.title.trim(), status: v.status, issue_date: v.issue_date, valid_until: v.valid_until,
        discount: Number(v.discount) || 0, notes: v.notes.trim() || null, terms: v.terms.trim() || null,
      }).eq('id', id))
      // Partidas: se reemplazan completas (simple y consistente para pocas filas)
      await mutate((sb) => sb.from('quotation_items').delete().eq('quotation_id', id))
      const rows = v.items.filter((i) => i.description.trim()).map((i, n) => ({
        quotation_id: id, description: i.description.trim().slice(0, 300), quantity: Number(i.quantity) || 1, unit_price: Number(i.unit_price) || 0, sort_order: n,
      }))
      if (rows.length) await mutate((sb) => sb.from('quotation_items').insert(rows))
      toast.show('Cotización guardada', 'success')
      q.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />
  if (!q.data) return <Skeleton height={48} lines={6} />

  return (
    <AdminPage title={`${quoteCode(q.data.number)} · ${q.data.title}`} description={`Cliente: ${q.data.clients?.name ?? '—'}`}
      actions={<>
        <Button to="/admin/cotizaciones" variant="ghost" iconLeft={<ArrowLeft size={18} />}>Cotizaciones</Button>
        <Button to={`/admin/cotizaciones/${id}/imprimir`} variant="outline" iconLeft={<Printer size={18} />}>{isDirty ? 'Guarda antes de imprimir' : 'Imprimir / PDF'}</Button>
      </>}>
      <form className="adm-form" onSubmit={handleSubmit(save)} noValidate>
        <section className="adm-panel">
          <div className="adm-form__grid">
            <Input label="Título" className="adm-form__full" required error={errors.title?.message} {...register('title', { required: 'Obligatorio', maxLength: 160 })} />
            <Select label="Estado" options={toOptions(quotationStatus)} {...register('status')} />
            <Input label="Descuento (RD$)" type="number" min={0} step="any" {...register('discount', { min: { value: 0, message: 'No puede ser negativo' } })} error={errors.discount?.message} />
            <Input label="Fecha de emisión" type="date" required {...register('issue_date', { required: 'Obligatorio' })} />
            <Input label="Válida hasta" type="date" required {...register('valid_until', { required: 'Obligatorio' })} />
          </div>
        </section>

        <section className="adm-panel" aria-labelledby="q-items">
          <h2 id="q-items">Partidas</h2>
          <div className="adm-items">
            {fields.map((f, i) => (
              <div key={f.id} className="adm-items__row">
                <Input label="Descripción" {...register(`items.${i}.description`, { required: 'Describe la partida', maxLength: 300 })} error={errors.items?.[i]?.description?.message} list="q-services" />
                <Input label="Cant." type="number" min={0.01} step="any" {...register(`items.${i}.quantity`, { required: true, min: 0.01 })} />
                <Input label="Precio unitario" type="number" min={0} step="any" {...register(`items.${i}.unit_price`, { required: true, min: 0 })} />
                <p className="adm-items__sum">{formatDOP((Number(items?.[i]?.quantity) || 0) * (Number(items?.[i]?.unit_price) || 0))}</p>
                <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Quitar partida ${i + 1}`}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <datalist id="q-services">{(services.data ?? []).map((s) => <option key={s.name} value={s.name} />)}</datalist>
          <div className="cluster">
            <Button type="button" variant="outline" size="sm" iconLeft={<Plus size={16} />} onClick={() => append({ description: '', quantity: '1', unit_price: '0' })}>Añadir partida</Button>
            {(services.data ?? []).slice(0, 6).map((s) => (
              <Button key={s.name} type="button" variant="ghost" size="sm" onClick={() => append({ description: s.name, quantity: '1', unit_price: String(s.base_price) })}>+ {s.name}</Button>
            ))}
          </div>
          <dl className="adm-totals">
            <div><dt>Subtotal</dt><dd>{formatDOP(t.subtotal)}</dd></div>
            <div><dt>Descuento</dt><dd>− {formatDOP(t.discount)}</dd></div>
            <div className="is-total"><dt>Total</dt><dd>{formatDOP(t.total)}</dd></div>
          </dl>
        </section>

        <section className="adm-panel">
          <div className="adm-form__grid">
            <Textarea label="Notas para el cliente" className="adm-form__full" rows={3} {...register('notes', { maxLength: 4000 })} />
            <Textarea label="Términos y condiciones" className="adm-form__full" rows={4} {...register('terms', { maxLength: 4000 })} hint="Se rellenan desde Configuración al crear la cotización." />
          </div>
        </section>
        <div className="adm-form__actions"><Button type="submit" loading={isSubmitting}>Guardar cotización</Button></div>
      </form>
    </AdminPage>
  )
}
