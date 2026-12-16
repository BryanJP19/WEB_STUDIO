import { formatDOP, formatDate } from '@/utils/format'
import { site } from '@/config/site'
import { computeQuote } from '../lib/quoteMath'
import { invoiceCode } from '../lib/invoices'
import { serviceUnits } from '../lib/labels'
import type { DocBusiness } from './QuoteDocument'
import './quote-doc.css'

export interface DocInvoice {
  number: number; title: string; status: string; issue_date: string; due_date: string; discount: number; tax_rate: number
  notes: string | null; terms: string | null; void_reason?: string | null
  clients: { name: string; business_name: string | null; phone?: string | null; email?: string | null; rnc?: string | null; address?: string | null } | null
  invoice_items: { description: string; quantity: number; unit_price: number; sort_order?: number; taxable: boolean; unit: string | null }[]
}

/**
 * Factura interna. NO es un comprobante fiscal: no lleva NCF ni e-CF
 * (la facturación electrónica DGII es la fase 10) y el documento lo dice.
 */
export function InvoiceDocument({ invoice: d, business: biz, paid }: { invoice: DocInvoice; business: DocBusiness | null; paid?: number }) {
  const items = [...d.invoice_items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const t = computeQuote(items, d.discount, d.tax_rate, 0)
  const anyExempt = items.some((i) => i.taxable === false)
  const voided = d.status === 'anulada'
  const draft = d.status === 'borrador'
  return (
    <article className={`adm-doc${voided ? ' is-voided' : ''}`}>
      {(voided || draft) && <p className="adm-doc__stamp" aria-hidden="true">{voided ? 'Anulada' : 'Borrador'}</p>}
      <header className="adm-doc__head">
        <div>
          <strong className="adm-doc__brand">{biz?.business_name ?? biz?.name ?? site.name}</strong>
          <p>{[biz?.owner_name ?? biz?.owner, biz?.whatsapp && `WhatsApp: +${biz.whatsapp}`, biz?.email, biz?.address].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="adm-doc__meta">
          <h1>Factura</h1>
          <p><strong>{draft ? 'Borrador' : invoiceCode(d.number)}</strong></p>
          <p>Fecha: {formatDate(d.issue_date)}</p>
          <p>Vence: {formatDate(d.due_date)}</p>
        </div>
      </header>
      <section className="adm-doc__client">
        <p className="adm-doc__label">Facturar a</p>
        <p><strong>{d.clients?.name}</strong>{d.clients?.business_name && ` — ${d.clients.business_name}`}</p>
        <p>{[d.clients?.rnc && `RNC/Cédula: ${d.clients.rnc}`, d.clients?.phone, d.clients?.email, d.clients?.address].filter(Boolean).join(' · ')}</p>
        <p className="adm-doc__title">{d.title}</p>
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
        {paid !== undefined && paid > 0 && !voided && <>
          <div><dt>Pagado</dt><dd>− {formatDOP(paid)}</dd></div>
          <div className="is-total"><dt>Saldo pendiente</dt><dd>{formatDOP(Math.max(t.total - paid, 0))}</dd></div>
        </>}
      </dl>
      {voided && d.void_reason && <section><p className="adm-doc__label">Motivo de la anulación</p><p>{d.void_reason}</p></section>}
      {d.notes && <section><p className="adm-doc__label">Notas</p><p className="adm-prewrap">{d.notes}</p></section>}
      {biz?.payment_info && !voided && <section><p className="adm-doc__label">Datos de pago</p><p className="adm-prewrap">{biz.payment_info}</p></section>}
      {d.terms && <section><p className="adm-doc__label">Términos</p><p className="adm-prewrap">{d.terms}</p></section>}
      <p className="adm-doc__foot">Montos en pesos dominicanos. Documento interno sin valor fiscal: no incluye Número de Comprobante Fiscal (NCF) ni comprobante electrónico (e-CF).</p>
    </article>
  )
}
