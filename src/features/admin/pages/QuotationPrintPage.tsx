import { useParams } from 'react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button, ErrorState, Skeleton } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { site } from '@/config/site'
import { useQuery } from '../lib/data'
import { quoteTotals } from '../lib/finance'
import { quoteCode } from './QuotationsPage'

interface Quote {
  number: number; title: string; issue_date: string; valid_until: string; discount: number; notes: string | null; terms: string | null
  clients: { name: string; business_name: string | null; phone: string | null; email: string | null } | null
  quotation_items: { description: string; quantity: number; unit_price: number; sort_order: number }[]
}
interface Settings { business_name: string; owner_name: string | null; whatsapp: string | null; email: string | null; address: string | null; payment_info: string | null }

/** Versión imprimible. «Guardar como PDF» desde el diálogo de impresión del navegador. */
export function QuotationPrintPage() {
  const { id = '' } = useParams()
  const q = useQuery<Quote>((sb) => sb.from('quotations').select('number, title, issue_date, valid_until, discount, notes, terms, clients(name, business_name, phone, email), quotation_items(description, quantity, unit_price, sort_order)').eq('id', id).single(), [id])
  const s = useQuery<Settings>((sb) => sb.from('settings').select('*').eq('id', 1).maybeSingle(), [])
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />
  if (!q.data) return <Skeleton height={48} lines={8} />
  const d = q.data
  const items = [...d.quotation_items].sort((a, b) => a.sort_order - b.sort_order)
  const t = quoteTotals(items, d.discount)
  const biz = s.data

  return (
    <div className="adm-print">
      <div className="cluster no-print adm-print__bar">
        <Button to={`/admin/cotizaciones/${id}`} variant="ghost" iconLeft={<ArrowLeft size={18} />}>Volver al editor</Button>
        <Button iconLeft={<Printer size={18} />} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
      </div>
      <article className="adm-doc">
        <header className="adm-doc__head">
          <div>
            <strong className="adm-doc__brand">{biz?.business_name ?? site.name}</strong>
            <p>{[biz?.owner_name, biz?.whatsapp && `WhatsApp: +${biz.whatsapp}`, biz?.email, biz?.address].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="adm-doc__meta">
            <h1>Cotización</h1>
            <p><strong>{quoteCode(d.number)}</strong></p>
            <p>Emitida: {formatDate(d.issue_date)}</p>
            <p>Válida hasta: {formatDate(d.valid_until)}</p>
          </div>
        </header>
        <section className="adm-doc__client">
          <p className="adm-doc__label">Para</p>
          <p><strong>{d.clients?.name}</strong>{d.clients?.business_name && ` — ${d.clients.business_name}`}</p>
          <p>{[d.clients?.phone, d.clients?.email].filter(Boolean).join(' · ')}</p>
          <p className="adm-doc__title">{d.title}</p>
        </section>
        <table className="adm-doc__table">
          <thead><tr><th scope="col">Descripción</th><th scope="col">Cant.</th><th scope="col">Precio</th><th scope="col">Importe</th></tr></thead>
          <tbody>
            {items.map((i, n) => (
              <tr key={n}><td>{i.description}</td><td>{Number(i.quantity)}</td><td>{formatDOP(Number(i.unit_price))}</td><td>{formatDOP(Number(i.quantity) * Number(i.unit_price))}</td></tr>
            ))}
          </tbody>
        </table>
        <dl className="adm-doc__totals">
          <div><dt>Subtotal</dt><dd>{formatDOP(t.subtotal)}</dd></div>
          {t.discount > 0 && <div><dt>Descuento</dt><dd>− {formatDOP(t.discount)}</dd></div>}
          <div className="is-total"><dt>Total (DOP)</dt><dd>{formatDOP(t.total)}</dd></div>
        </dl>
        {d.notes && <section><p className="adm-doc__label">Notas</p><p className="adm-prewrap">{d.notes}</p></section>}
        {biz?.payment_info && <section><p className="adm-doc__label">Datos de pago</p><p className="adm-prewrap">{biz.payment_info}</p></section>}
        {d.terms && <section><p className="adm-doc__label">Términos</p><p className="adm-prewrap">{d.terms}</p></section>}
        <p className="adm-doc__foot">Precios en pesos dominicanos. Esta cotización es válida hasta la fecha indicada.</p>
      </article>
    </div>
  )
}
