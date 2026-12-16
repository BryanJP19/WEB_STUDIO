import { formatDOP, formatDate } from '@/utils/format'
import { site } from '@/config/site'
import { computeQuote } from '../lib/quoteMath'
import { serviceUnits } from '../lib/labels'
import './quote-doc.css'

export const quoteCode = (n: number) => `COT-${String(n).padStart(4, '0')}`

export interface DocQuote {
  number: number; title: string; issue_date: string; valid_until: string; discount: number; notes: string | null; terms: string | null
  tax_rate: number; deposit_percent: number; estimated_days: number | null
  clients: { name: string; business_name: string | null; phone?: string | null; email?: string | null; rnc?: string | null } | null
  quotation_items: { description: string; quantity: number; unit_price: number; sort_order?: number; taxable: boolean; unit: string | null }[]
}
export interface DocBusiness { business_name?: string; name?: string; owner_name?: string | null; owner?: string | null; whatsapp: string | null; email: string | null; address: string | null; payment_info: string | null }

/** Documento de la cotización (lo comparten el PDF del panel y la página pública) */
export function QuoteDocument({ quote: d, business: biz }: { quote: DocQuote; business: DocBusiness | null }) {
  const items = [...d.quotation_items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const t = computeQuote(items, d.discount, d.tax_rate, d.deposit_percent)
  const anyExempt = items.some((i) => i.taxable === false)
  return (
    <article className="adm-doc">
      <header className="adm-doc__head">
        <div>
          <strong className="adm-doc__brand">{biz?.business_name ?? biz?.name ?? site.name}</strong>
          <p>{[biz?.owner_name ?? biz?.owner, biz?.whatsapp && `WhatsApp: +${biz.whatsapp}`, biz?.email, biz?.address].filter(Boolean).join(' · ')}</p>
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
        <p>{[d.clients?.rnc && `RNC/Cédula: ${d.clients.rnc}`, d.clients?.phone, d.clients?.email].filter(Boolean).join(' · ')}</p>
        <p className="adm-doc__title">{d.title}</p>
        {d.estimated_days && <p>Tiempo estimado de entrega: <strong>{d.estimated_days} días</strong> desde el anticipo.</p>}
      </section>
      <table className="adm-doc__table">
        <thead><tr><th scope="col">Descripción</th><th scope="col">Cant.</th><th scope="col">Precio</th><th scope="col">Importe</th></tr></thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={n}>
              <td>{i.description}{i.taxable === false && anyExempt && <small> (exento de ITBIS)</small>}</td>
              <td>{Number(i.quantity)}{i.unit && i.unit !== 'proyecto' ? ` ${serviceUnits[i.unit] ?? i.unit}` : ''}</td>
              <td>{formatDOP(Number(i.unit_price))}</td>
              <td>{formatDOP(Number(i.quantity) * Number(i.unit_price))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="adm-doc__totals">
        <div><dt>Subtotal</dt><dd>{formatDOP(t.subtotal)}</dd></div>
        {t.discount > 0 && <div><dt>Descuento</dt><dd>− {formatDOP(t.discount)}</dd></div>}
        {Number(d.tax_rate) > 0 && <div><dt>ITBIS {Number(d.tax_rate)} %</dt><dd>{formatDOP(t.tax)}</dd></div>}
        <div className="is-total"><dt>Total (DOP)</dt><dd>{formatDOP(t.total)}</dd></div>
        {Number(d.deposit_percent) > 0 && <>
          <div><dt>Anticipo ({Number(d.deposit_percent)} %)</dt><dd>{formatDOP(t.deposit)}</dd></div>
          <div><dt>Resto a la entrega</dt><dd>{formatDOP(t.balance)}</dd></div>
        </>}
      </dl>
      {d.notes && <section><p className="adm-doc__label">Notas</p><p className="adm-prewrap">{d.notes}</p></section>}
      {biz?.payment_info && <section><p className="adm-doc__label">Datos de pago</p><p className="adm-prewrap">{biz.payment_info}</p></section>}
      {d.terms && <section><p className="adm-doc__label">Términos</p><p className="adm-prewrap">{d.terms}</p></section>}
      <p className="adm-doc__foot">Precios en pesos dominicanos. Esta cotización es válida hasta la fecha indicada. Documento informativo: no es un comprobante fiscal.</p>
    </article>
  )
}
