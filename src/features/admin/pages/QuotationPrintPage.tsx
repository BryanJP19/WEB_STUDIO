import { useParams } from 'react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button, ErrorState, Skeleton } from '@/components/ui'
import { useQuery } from '../lib/data'
import { QuoteDocument } from '../components/QuoteDocument'

interface Quote {
  number: number; title: string; issue_date: string; valid_until: string; discount: number; notes: string | null; terms: string | null
  tax_rate: number; deposit_percent: number; estimated_days: number | null
  clients: { name: string; business_name: string | null; phone: string | null; email: string | null; rnc: string | null } | null
  quotation_items: { description: string; quantity: number; unit_price: number; sort_order: number; taxable: boolean; unit: string | null }[]
}
interface Settings { business_name: string; owner_name: string | null; whatsapp: string | null; email: string | null; address: string | null; payment_info: string | null }

/** Versión imprimible. «Guardar como PDF» desde el diálogo de impresión del navegador. */
export function QuotationPrintPage() {
  const { id = '' } = useParams()
  const q = useQuery<Quote>((sb) => sb.from('quotations').select('number, title, issue_date, valid_until, discount, notes, terms, tax_rate, deposit_percent, estimated_days, clients(name, business_name, phone, email, rnc), quotation_items(description, quantity, unit_price, sort_order, taxable, unit)').eq('id', id).single(), [id])
  const s = useQuery<Settings>((sb) => sb.from('settings').select('business_name, owner_name, whatsapp, email, address, payment_info').eq('id', 1).maybeSingle(), [])
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />
  if (!q.data) return <Skeleton height={48} lines={8} />
  return (
    <div className="adm-print">
      <div className="cluster no-print adm-print__bar">
        <Button to={`/admin/cotizaciones/${id}`} variant="ghost" iconLeft={<ArrowLeft size={18} />}>Volver al editor</Button>
        <Button iconLeft={<Printer size={18} />} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
      </div>
      <QuoteDocument quote={q.data} business={s.data ?? null} />
    </div>
  )
}
