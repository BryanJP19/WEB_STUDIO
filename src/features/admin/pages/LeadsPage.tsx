import { useState } from 'react'
import { Button, EmptyState, ErrorState, Modal, Select, Skeleton, useToast } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { waLink } from '@/services/whatsapp'
import { site } from '@/config/site'
import { AdminPage, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { leadSources, leadStatus, toOptions } from '../lib/labels'

interface Lead { id: string; source: string; name: string; phone: string; email: string | null; business_type: string | null; message: string | null; estimate_min: number | null; estimate_max: number | null; payload: Record<string, unknown> | null; status: string; client_id: string | null; created_at: string }

/** Teléfono local de 10 dígitos (RD) → formato internacional con código 1 */
const toWhatsApp = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }

/** Solicitudes llegadas desde el formulario de contacto y el cotizador */
export function LeadsPage() {
  const toast = useToast()
  const [status, setStatus] = useState('nuevo')
  const [open, setOpen] = useState<Lead | null>(null)
  const leads = useQuery<Lead[]>((sb) => sb.from('leads').select('*').order('created_at', { ascending: false }).limit(1000), [])
  const rows = (leads.data ?? []).filter((l) => !status || l.status === status)

  const setLeadStatus = async (l: Lead, s: string) => {
    try { await mutate((sb) => sb.from('leads').update({ status: s }).eq('id', l.id)); leads.reload(); setOpen((o) => (o ? { ...o, status: s } : o)) } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const convert = async (l: Lead) => {
    try {
      const c = await mutate<{ id: string }>((sb) => sb.from('clients').insert({
        name: l.name, phone: l.phone, email: l.email || null, business_type: l.business_type, source: leadSources[l.source] ?? l.source, status: 'prospecto',
        notes: [l.message, l.estimate_min ? `Estimado web: ${formatDOP(Number(l.estimate_min))} – ${formatDOP(Number(l.estimate_max ?? l.estimate_min))}` : null].filter(Boolean).join('\n\n') || null,
      }).select('id').single())
      await mutate((sb) => sb.from('leads').update({ status: 'convertido', client_id: c?.id ?? null }).eq('id', l.id))
      toast.show('Cliente creado a partir de la solicitud', 'success')
      setOpen(null); leads.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Solicitudes" description="Mensajes del formulario de contacto y del cotizador de la web.">
      <div className="adm-toolbar">
        <Select label="Estado" className="adm-filter" options={toOptions(leadStatus)} placeholder="Todas" value={status} onChange={(e) => setStatus(e.target.value)} />
        <span className="adm-muted">{rows.length} solicitudes</span>
      </div>
      {leads.error ? <ErrorState message={leads.error} onRetry={leads.reload} /> : !leads.data ? <Skeleton height={44} lines={5} /> : rows.length === 0 ? (
        <EmptyState title="Sin solicitudes" description="Cuando alguien escriba desde la web aparecerá aquí." />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Fecha</th><th scope="col">Nombre</th><th scope="col">Origen</th><th scope="col">Estimado</th><th scope="col">Estado</th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="is-link" onClick={() => setOpen(l)}>
                  <td data-label="Fecha">{formatDate(l.created_at.slice(0, 10))}</td>
                  <td data-label="Nombre"><button type="button" className="adm-linkbtn" onClick={() => setOpen(l)}>{l.name}</button></td>
                  <td data-label="Origen">{leadSources[l.source] ?? l.source}</td>
                  <td data-label="Estimado">{l.estimate_min ? `${formatDOP(Number(l.estimate_min))} – ${formatDOP(Number(l.estimate_max ?? l.estimate_min))}` : '—'}</td>
                  <td data-label="Estado"><StatusBadge map={leadStatus} value={l.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open !== null} onClose={() => setOpen(null)} title={open ? `Solicitud de ${open.name}` : ''} size="lg"
        footer={open && <>
          <Button href={waLink(`Hola ${open.name}, te escribo de ${site.shortName} por tu solicitud.`, toWhatsApp(open.phone))} external variant="whatsapp">Responder por WhatsApp</Button>
          {open.status !== 'convertido' && <Button variant="outline" onClick={() => void convert(open)}>Convertir en cliente</Button>}
        </>}>
        {open && (
          <div className="adm-detail">
            <dl>
              <div><dt>Teléfono</dt><dd>{open.phone}</dd></div>
              {open.email && <div><dt>Correo</dt><dd>{open.email}</dd></div>}
              {open.business_type && <div><dt>Negocio</dt><dd>{open.business_type}</dd></div>}
              <div><dt>Origen</dt><dd>{leadSources[open.source] ?? open.source}</dd></div>
              <div><dt>Recibida</dt><dd>{new Date(open.created_at).toLocaleString('es-DO')}</dd></div>
            </dl>
            {open.message && <p className="adm-prewrap">{open.message}</p>}
            {open.payload && <details><summary>Detalle técnico del cotizador</summary><pre className="adm-pre">{JSON.stringify(open.payload, null, 2)}</pre></details>}
            <Select label="Estado" options={toOptions(leadStatus)} value={open.status} onChange={(e) => void setLeadStatus(open, e.target.value)} />
          </div>
        )}
      </Modal>
    </AdminPage>
  )
}
