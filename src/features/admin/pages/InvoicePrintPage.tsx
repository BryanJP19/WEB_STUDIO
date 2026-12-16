import { useParams } from 'react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button, ErrorState, Skeleton } from '@/components/ui'
import { useQuery } from '../lib/data'
import { InvoiceDocument, type DocInvoice } from '../components/InvoiceDocument'
import type { DocBusiness } from '../components/QuoteDocument'

/** Versión imprimible de la factura. «Guardar como PDF» desde el diálogo de impresión del navegador. */
export function InvoicePrintPage() {
  const { id = '' } = useParams()
  const inv = useQuery<DocInvoice>((sb) => sb.from('invoices').select('number, title, status, issue_date, due_date, discount, tax_rate, notes, terms, void_reason, clients(name, business_name, phone, email, rnc, address), invoice_items(description, quantity, unit_price, sort_order, taxable, unit)').eq('id', id).single(), [id])
  const paid = useQuery<{ paid: number }>((sb) => sb.from('invoice_summary').select('paid').eq('invoice_id', id).single(), [id])
  const biz = useQuery<DocBusiness>((sb) => sb.from('settings').select('business_name, owner_name, whatsapp, email, address, payment_info').eq('id', 1).maybeSingle(), [])
  if (inv.error) return <ErrorState message={inv.error} onRetry={inv.reload} />
  if (!inv.data) return <Skeleton height={48} lines={8} />
  return (
    <div className="adm-print">
      <div className="cluster no-print adm-print__bar">
        <Button to={`/admin/facturas/${id}`} variant="ghost" iconLeft={<ArrowLeft size={18} />}>Volver a la factura</Button>
        <Button iconLeft={<Printer size={18} />} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
      </div>
      <InvoiceDocument invoice={inv.data} business={biz.data ?? null} paid={Number(paid.data?.paid ?? 0)} />
    </div>
  )
}
