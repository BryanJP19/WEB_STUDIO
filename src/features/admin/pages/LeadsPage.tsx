import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { Button, EmptyState, ErrorState, Input, Modal, Select, Skeleton, useToast } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { waLink } from '@/services/whatsapp'
import { site } from '@/config/site'
import { AdminPage, StatusBadge } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { leadSources, leadStatus, toOptions } from '../lib/labels'
import { lostReasons } from '../lib/crm'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'

interface Lead {
  id: string; source: string; name: string; phone: string; email: string | null; business_type: string | null; message: string | null
  estimate_min: number | null; estimate_max: number | null; payload: Record<string, unknown> | null; status: string
  client_id: string | null; assigned_to: string | null; lost_reason: string | null; created_at: string
}
interface ConvertResult { client_id: string; created: boolean; matched_by: 'telefono' | 'correo' | 'ya_convertida' | null; opportunity_id: string | null }

/** Teléfono local de 10 dígitos (RD) → formato internacional con código 1 */
const toWhatsApp = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }
const estimate = (l: Lead) => (l.estimate_min ? `${formatDOP(Number(l.estimate_min))} – ${formatDOP(Number(l.estimate_max ?? l.estimate_min))}` : '—')

/** Solicitudes llegadas desde el formulario de contacto y el cotizador */
export function LeadsPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : null
  const { team, nameOf } = useTeam()
  const [status, setStatus] = useState('nuevo')
  const [owner, setOwner] = useState('')
  const [open, setOpen] = useState<Lead | null>(null)
  const [discarding, setDiscarding] = useState<Lead | null>(null)
  const [converting, setConverting] = useState(false)
  const [quoting, setQuoting] = useState(false)
  const [withOpp, setWithOpp] = useState(true)
  const leads = useQuery<Lead[]>((sb) => sb.from('leads').select('*').order('created_at', { ascending: false }).limit(1000), [])
  const rows = (leads.data ?? []).filter((l) => (!status || l.status === status) && (!owner || (owner === 'mias' ? l.assigned_to === me : owner === 'sin' ? !l.assigned_to : l.assigned_to === owner)))
  const canEdit = can('crm.editar')

  const update = async (l: Lead, patch: Partial<Lead>) => {
    try {
      const saved = await mutate<unknown[]>((sb) => sb.from('leads').update(patch).eq('id', l.id).select('id'))
      if (!saved?.length) throw new Error('No se guardó: revisa tus permisos.')
      leads.reload(); setOpen((o) => (o && o.id === l.id ? { ...o, ...patch } : o))
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  const convert = async (l: Lead) => {
    setConverting(true)
    try {
      const r = await mutate<ConvertResult>((sb) => sb.rpc('convert_lead', { p_lead: l.id, p_create_opportunity: withOpp }))
      if (!r) throw new Error('No se pudo convertir la solicitud.')
      const msg = r.matched_by === 'ya_convertida' ? 'Esta solicitud ya estaba convertida.'
        : r.created ? `Cliente creado${r.opportunity_id ? ' con su oportunidad' : ''}.`
        : `Ya existía un cliente con el mismo ${r.matched_by === 'telefono' ? 'teléfono' : 'correo'}: se vinculó la solicitud a ese cliente${r.opportunity_id ? ' y se creó la oportunidad' : ''}.`
      toast.show(msg, 'success')
      setOpen(null); leads.reload()
      navigate(`/admin/clientes/${r.client_id}`)
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setConverting(false) }
  }

  // Partidas exactas del cotizador web (payload.lines): mismo motor de precios, mismos importes
  const quoteFromLead = async (l: Lead) => {
    setQuoting(true)
    try {
      const qid = await mutate<string>((sb) => sb.rpc('create_quotation_from_lead', { p_lead: l.id }))
      toast.show('Cotización en borrador creada con las partidas del cotizador', 'success')
      if (qid) navigate(`/admin/cotizaciones/${qid}`)
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setQuoting(false) }
  }

  return (
    <AdminPage title="Solicitudes" description="Mensajes del formulario de contacto y del cotizador de la web.">
      <div className="adm-toolbar">
        <Select label="Estado" className="adm-filter" options={toOptions(leadStatus)} placeholder="Todas" value={status} onChange={(e) => setStatus(e.target.value)} />
        <Select label="Responsable" className="adm-filter" placeholder="Todos" value={owner} onChange={(e) => setOwner(e.target.value)}
          options={[{ value: 'mias', label: 'Mías' }, { value: 'sin', label: 'Sin asignar' }, ...team.map((t) => ({ value: t.id, label: t.name }))]} />
        <span className="adm-muted">{rows.length} solicitudes</span>
      </div>
      {leads.error ? <ErrorState message={leads.error} onRetry={leads.reload} /> : !leads.data ? <Skeleton height={44} lines={5} /> : rows.length === 0 ? (
        <EmptyState title="Sin solicitudes" description={status || owner ? 'Ninguna coincide con los filtros.' : 'Cuando alguien escriba desde la web aparecerá aquí.'} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Fecha</th><th scope="col">Nombre</th><th scope="col">Origen</th><th scope="col">Estimado</th><th scope="col">Responsable</th><th scope="col">Estado</th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="is-link" onClick={() => setOpen(l)}>
                  <td data-label="Fecha">{formatDate(l.created_at.slice(0, 10))}</td>
                  <td data-label="Nombre"><button type="button" className="adm-linkbtn" onClick={() => setOpen(l)}>{l.name}</button></td>
                  <td data-label="Origen">{leadSources[l.source] ?? l.source}</td>
                  <td data-label="Estimado">{estimate(l)}</td>
                  <td data-label="Responsable">{nameOf(l.assigned_to)}</td>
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
          {open.status === 'convertido' && open.client_id && <Button variant="outline" to={`/admin/clientes/${open.client_id}`}>Ver cliente</Button>}
          {canEdit && open.status !== 'convertido' && open.status !== 'descartado' && <Button variant="ghost" onClick={() => setDiscarding(open)}>Descartar</Button>}
          {canEdit && can('crm.crear') && open.status !== 'convertido' && <Button variant={open.source === 'cotizador' && can('cotizaciones.crear') ? 'outline' : 'primary'} loading={converting} onClick={() => void convert(open)}>Convertir en cliente</Button>}
          {open.source === 'cotizador' && open.status !== 'descartado' && can('cotizaciones.crear') && can('crm.crear') && <Button loading={quoting} onClick={() => void quoteFromLead(open)}>Crear cotización</Button>}
        </>}>
        {open && (
          <div className="adm-detail">
            <dl>
              <div><dt>Teléfono</dt><dd>{open.phone}</dd></div>
              {open.email && <div><dt>Correo</dt><dd>{open.email}</dd></div>}
              {open.business_type && <div><dt>Negocio</dt><dd>{open.business_type}</dd></div>}
              <div><dt>Origen</dt><dd>{leadSources[open.source] ?? open.source}</dd></div>
              <div><dt>Estimado</dt><dd>{estimate(open)}</dd></div>
              <div><dt>Recibida</dt><dd>{new Date(open.created_at).toLocaleString('es-DO')}</dd></div>
              {open.lost_reason && <div><dt>Descartada</dt><dd>{open.lost_reason}</dd></div>}
            </dl>
            {open.message && <p className="adm-prewrap">{open.message}</p>}
            {open.payload && <details><summary>Detalle técnico del cotizador</summary><pre className="adm-pre">{JSON.stringify(open.payload, null, 2)}</pre></details>}
            {canEdit && (
              <div className="adm-form__grid">
                <Select label="Responsable" placeholder="Sin asignar" value={open.assigned_to ?? ''} options={team.map((t) => ({ value: t.id, label: t.name }))}
                  onChange={(e) => void update(open, { assigned_to: e.target.value || null })} />
                <Select label="Estado" value={open.status}
                  options={toOptions(leadStatus).filter((o) => o.value === open.status || ['nuevo', 'contactado'].includes(o.value))}
                  onChange={(e) => void update(open, { status: e.target.value })} hint="Para convertir o descartar usa los botones de abajo." />
              </div>
            )}
            {canEdit && open.status !== 'convertido' && (
              <label className="adm-check"><input type="checkbox" checked={withOpp} onChange={(e) => setWithOpp(e.target.checked)} /> Al convertir, crear también una oportunidad en el embudo</label>
            )}
          </div>
        )}
      </Modal>

      <Modal open={discarding !== null} onClose={() => setDiscarding(null)} title="Descartar solicitud" description={discarding?.name} size="sm">
        {discarding && <DiscardForm onCancel={() => setDiscarding(null)} onSubmit={async (reason) => { await update(discarding, { status: 'descartado', lost_reason: reason }); setDiscarding(null) }} />}
      </Modal>
    </AdminPage>
  )
}

function DiscardForm({ onSubmit, onCancel }: { onSubmit: (reason: string) => Promise<void>; onCancel: () => void }) {
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<{ reason: string; detail: string }>({ defaultValues: { reason: '', detail: '' } })
  const reason = useWatch({ control, name: 'reason' })
  const options = ['Spam o datos falsos', 'Duplicada', ...lostReasons]
  return (
    <form className="adm-form" onSubmit={handleSubmit((v) => onSubmit(v.reason === 'Otro' ? v.detail.trim() : [v.reason, v.detail.trim()].filter(Boolean).join(' · ')))} noValidate>
      <Select label="Motivo" required placeholder="Selecciona…" options={options} error={errors.reason?.message} {...register('reason', { required: 'Elige un motivo' })} />
      <Input label={reason === 'Otro' ? 'Explica el motivo' : 'Detalle (opcional)'} error={errors.detail?.message}
        {...register('detail', { validate: (v) => reason !== 'Otro' || v.trim().length >= 3 || 'Escribe al menos 3 caracteres', maxLength: { value: 250, message: 'Máximo 250' } })} />
      <div className="adm-form__actions">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={isSubmitting}>Descartar</Button>
      </div>
    </form>
  )
}
