/** Lo que devuelven las funciones portal_* (sin datos internos) */
export interface PortalProject { id: string; name: string; status: string; start_date: string | null; due_date: string | null; site_url: string | null; percent: number | null; tasks_total: number | null; tasks_done: number | null }
export interface PortalQuote { id: string; number: number; title: string; status: string; issue_date: string; valid_until: string; total: number; token: string }
export interface PortalInvoiceRow { id: string; number: number; title: string; issue_date: string; due_date: string; total: number; paid: number; balance: number; payment_status: string; days_overdue: number }
export interface PortalSubscription { plan: string; monthly_fee: number; status: string; billing_day: number; start_date: string }
export interface PortalTicketRow { id: string; number: number; subject: string; status: string; category: string; created_at: string; updated_at: string }
export interface PortalOverview {
  client: { name: string; business_name: string | null }
  business: { name: string; whatsapp: string | null; email: string | null; payment_info: string | null } | null
  projects: PortalProject[]; quotations: PortalQuote[]; invoices: PortalInvoiceRow[]; subscriptions: PortalSubscription[]; balance: number; tickets?: PortalTicketRow[]
}
