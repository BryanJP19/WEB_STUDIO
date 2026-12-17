import { useParams } from 'react-router'
import { ArrowLeft, MessageCircle, Printer } from 'lucide-react'
import { Button, ErrorState, Skeleton } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { site } from '@/config/site'
import { waLink } from '@/services/whatsapp'
import { StatCard, StatusBadge } from '@/features/admin/components/AdminPage'
import { InvoiceDocument, type DocInvoice } from '@/features/admin/components/InvoiceDocument'
import type { DocBusiness } from '@/features/admin/components/QuoteDocument'
import { useQuery } from '@/features/admin/lib/data'
import { invoiceCode } from '@/features/admin/lib/invoices'
import { invoicePaymentStatus, transactionMethods } from '@/features/admin/lib/labels'

interface PortalInvoice extends DocInvoice {
  id: string
  summary: { total: number; paid: number; balance: number; payment_status: string; days_overdue: number }
  payments: { date: string; amount: number; method: string | null }[]
  business: DocBusiness | null
}

export function PortalInvoicePage() {
  const { id = '' } = useParams()
  const q = useQuery<PortalInvoice>((sb) => sb.rpc('portal_invoice', { p_id: id }), [id])
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />
  if (!q.data) return <Skeleton height={80} lines={6} />
  const d = q.data
  const s = d.summary
  const balance = Number(s.balance)
  const code = invoiceCode(d.number)
  const whatsapp = d.business?.whatsapp || site.whatsapp
  return (
    <div className="stack ptl-stack">
      <div className="cluster no-print">
        <Button to="/portal" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} />}>Volver</Button>
        <Button variant="outline" size="sm" iconLeft={<Printer size={16} />} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
      </div>
      <header className="no-print">
        <h1>{code} · {d.title}</h1>
        <StatusBadge map={invoicePaymentStatus} value={s.payment_status} />
      </header>
      <div className="adm-stats no-print">
        <StatCard label="Total" value={formatDOP(Number(s.total))} />
        <StatCard label="Pagado" value={formatDOP(Number(s.paid))} tone="success" />
        <StatCard label="Saldo pendiente" value={formatDOP(balance)} tone={balance > 0 ? (s.days_overdue > 0 ? 'danger' : 'warning') : 'success'}
          hint={balance > 0 ? (s.days_overdue > 0 ? `Venció hace ${s.days_overdue} días` : `Vence el ${formatDate(d.due_date)}`) : 'Pagada. ¡Gracias!'} />
      </div>
      {balance > 0 && (
        <section className="adm-panel no-print" aria-labelledby="ptl-pay">
          <h2 id="ptl-pay">Cómo pagar</h2>
          {d.business?.payment_info ? <p className="adm-prewrap">{d.business.payment_info}</p> : <p className="adm-muted">Escríbenos y te enviamos los datos de pago.</p>}
          <Button variant="whatsapp" href={waLink(`Hola, ya realicé el pago de la factura ${code} por ${formatDOP(balance)}. Les envío el comprobante.`, whatsapp)} external iconLeft={<MessageCircle size={16} />}>Enviar comprobante por WhatsApp</Button>
          <p className="adm-muted">Registraremos tu pago en cuanto lo confirmemos; el saldo se actualizará aquí.</p>
        </section>
      )}
      {d.payments.length > 0 && (
        <section className="adm-panel no-print" aria-labelledby="ptl-pays">
          <h2 id="ptl-pays">Pagos recibidos</h2>
          <ul className="adm-list">
            {d.payments.map((p, n) => <li key={n}><span>{formatDate(p.date)}{p.method ? ` · ${transactionMethods[p.method] ?? p.method}` : ''}</span><strong>{formatDOP(Number(p.amount))}</strong></li>)}
          </ul>
        </section>
      )}
      <InvoiceDocument invoice={d} business={d.business} paid={Number(s.paid)} />
    </div>
  )
}
