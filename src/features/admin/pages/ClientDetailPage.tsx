import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { Check, MessageCircle, Pencil, Plus, Star, Trash2, X } from 'lucide-react'
import { Badge, Button, Checkbox, ErrorState, Input, Modal, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { formatDOP, formatDate } from '@/utils/format'
import { waLink } from '@/services/whatsapp'
import { AdminPage, StatusBadge } from '../components/AdminPage'
import { RecordForm, toFormValues } from '../components/RecordForm'
import { OpportunityForm, type OpportunityRow } from '../components/OpportunityForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { activityKinds, clientKinds, formatRnc, localToISO, normalizeRnc, stageMap, tagColors } from '../lib/crm'
import { ticketStatus, clientStatus, invoicePaymentStatus, leadStatus, projectStatus, quotationStatus, toOptions } from '../lib/labels'
import { invoiceCode } from '../lib/invoices'
import { computeQuote } from '../lib/quoteMath'
import { useTeam } from '../lib/team'
import { useAuth } from '../auth/AuthProvider'
import { clientFields } from './resources'
import { PortalAccess } from '../components/PortalAccess'
import { ticketCode } from './SupportPage'

interface Client {
  id: string; name: string; kind: string; business_name: string | null; business_type: string | null; rnc: string | null
  email: string | null; phone: string | null; city: string | null; address: string | null; website: string | null
  source: string | null; status: string; notes: string | null; owner_id: string | null; created_at: string
}
interface Contact { id: string; name: string; position: string | null; phone: string | null; email: string | null; is_primary: boolean; notes: string | null }
interface Tag { id: string; name: string; color: string }
interface Activity { id: string; kind: string; subject: string; notes: string | null; due_at: string | null; done_at: string | null; owner_id: string | null; created_at: string }

const toWa = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }
const dt = (iso: string) => new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })

/** Mutación que debe afectar al menos una fila (RLS sin permiso = 0 filas, no error) */
async function write(run: Parameters<typeof mutate>[0], what = 'No se guardó') {
  const rows = await mutate<unknown[]>(run)
  if (!rows?.length) throw new Error(`${what}: tu usuario no tiene permiso o el registro ya no existe.`)
}

export function ClientDetailPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const { can, state } = useAuth()
  const me = state.status === 'signed-in' ? state.session.user.id : null
  const { team, nameOf } = useTeam()
  const fail = (e: unknown) => toast.show((e as Error).message, 'error')

  const client = useQuery<Client>((sb) => sb.from('clients').select('*').eq('id', id).single(), [id])
  const contacts = useQuery<Contact[]>((sb) => sb.from('contacts').select('*').eq('client_id', id).order('is_primary', { ascending: false }).order('name'), [id])
  const tags = useQuery<Tag[]>((sb) => sb.from('tags').select('id, name, color').order('name'), [])
  const clientTags = useQuery<{ tag_id: string }[]>((sb) => sb.from('client_tags').select('tag_id').eq('client_id', id), [id])
  const activities = useQuery<Activity[]>((sb) => sb.from('activities').select('*').eq('client_id', id).order('created_at', { ascending: false }).limit(200), [id])
  const opps = useQuery<OpportunityRow[]>((sb) => sb.from('opportunities').select('*').eq('client_id', id).order('updated_at', { ascending: false }), [id])
  const leads = useQuery<{ id: string; source: string; status: string; created_at: string; message: string | null }[]>((sb) => sb.from('leads').select('id, source, status, created_at, message').eq('client_id', id).order('created_at', { ascending: false }), [id])
  const none = Promise.resolve({ data: [], error: null })
  const quotes = useQuery<{ id: string; number: number; title: string; status: string; issue_date: string; discount: number; tax_rate: number; deposit_percent: number; quotation_items: { quantity: number; unit_price: number; taxable: boolean }[] }[]>(
    (sb) => (can('cotizaciones.ver') ? sb.from('quotations').select('id, number, title, status, issue_date, discount, tax_rate, deposit_percent, quotation_items(quantity, unit_price, taxable)').eq('client_id', id).order('issue_date', { ascending: false }) : none), [id])
  const projects = useQuery<{ id: string; name: string; status: string; due_date: string | null }[]>(
    (sb) => (can('proyectos.ver') ? sb.from('projects').select('id, name, status, due_date').eq('client_id', id).order('created_at', { ascending: false }) : none), [id])
  const payments = useQuery<{ id: string; amount: number; date: string; description: string | null; type: string }[]>(
    (sb) => (can('finanzas.ver') ? sb.from('transactions').select('id, amount, date, description, type').eq('client_id', id).eq('type', 'ingreso').is('voided_at', null).order('date', { ascending: false }) : none), [id])

  const invoices = useQuery<{ invoice_id: string; number: number; title: string; status: string; payment_status: string; total: number; balance: number }[]>(
    (sb) => (can('facturacion.ver') ? sb.from('invoice_summary').select('invoice_id, number, title, status, payment_status, total, balance').eq('client_id', id).order('number', { ascending: false }) : none), [id])

  const waConv = useQuery<{ id: string; unread: number }[]>((sb) => (can('whatsapp.ver') ? sb.from('wa_conversations').select('id, unread').eq('client_id', id).limit(1) : none), [id])
  const tickets = useQuery<{ id: string; number: number; subject: string; status: string; created_at: string }[]>(
    (sb) => (can('soporte.ver') ? sb.from('support_tickets').select('id, number, subject, status, created_at').eq('client_id', id).order('updated_at', { ascending: false }).limit(20) : none), [id])

  const [editingClient, setEditingClient] = useState(false)
  const [contact, setContact] = useState<Contact | 'new' | null>(null)
  const [opp, setOpp] = useState<OpportunityRow | 'new' | null>(null)
  const [newTag, setNewTag] = useState('')

  if (client.error) return <ErrorState message={client.error} onRetry={client.reload} />
  if (!client.data) return <Skeleton height={60} lines={6} />
  const c = client.data
  const canEdit = can('crm.editar'), canCreate = can('crm.crear'), canDelete = can('crm.eliminar')
  const assigned = new Set((clientTags.data ?? []).map((t) => t.tag_id))

  const saveClient = async (values: Record<string, string | boolean>) => {
    const fields = clientFields()
    const payload = cleanValues(values, [], [])
    const rnc = normalizeRnc(payload.rnc)
    if (rnc.error) { toast.show(rnc.error, 'error'); return }
    payload.rnc = rnc.value
    try {
      await write((sb) => sb.from('clients').update(Object.fromEntries(fields.map((f) => [f.name, payload[f.name]]))).eq('id', id).select('id'))
      toast.show('Cliente actualizado', 'success'); setEditingClient(false); client.reload()
    } catch (e) { fail(e) }
  }
  const setOwner = async (owner_id: string) => {
    try { await write((sb) => sb.from('clients').update({ owner_id: owner_id || null }).eq('id', id).select('id')); client.reload() } catch (e) { fail(e) }
  }

  const toggleTag = async (tagId: string) => {
    try {
      if (assigned.has(tagId)) await write((sb) => sb.from('client_tags').delete().eq('client_id', id).eq('tag_id', tagId).select('tag_id'), 'No se quitó la etiqueta')
      else await write((sb) => sb.from('client_tags').insert({ client_id: id, tag_id: tagId }).select('tag_id'), 'No se añadió la etiqueta')
      clientTags.reload()
    } catch (e) { fail(e) }
  }
  const createTag = async () => {
    const name = newTag.trim()
    if (!name) return
    try {
      const existing = (tags.data ?? []).find((t) => t.name.toLowerCase() === name.toLowerCase())
      const tagId = existing?.id ?? (await mutate<{ id: string }>((sb) => sb.from('tags').insert({ name, color: 'azul' }).select('id').single()))?.id
      if (tagId && !assigned.has(tagId)) await write((sb) => sb.from('client_tags').insert({ client_id: id, tag_id: tagId }).select('tag_id'), 'No se añadió la etiqueta')
      setNewTag(''); tags.reload(); clientTags.reload()
    } catch (e) { fail(e) }
  }

  const saveContact = async (v: ContactValues) => {
    const payload = { name: v.name.trim(), position: v.position.trim() || null, phone: v.phone.trim() || null, email: v.email.trim() || null, notes: v.notes.trim() || null, is_primary: v.is_primary }
    try {
      // Solo puede haber un contacto principal: primero se desmarca el anterior
      if (payload.is_primary) await mutate((sb) => sb.from('contacts').update({ is_primary: false }).eq('client_id', id).eq('is_primary', true).neq('id', contact !== 'new' && contact ? contact.id : '00000000-0000-0000-0000-000000000000'))
      if (contact === 'new') await write((sb) => sb.from('contacts').insert({ ...payload, client_id: id }).select('id'))
      else if (contact) await write((sb) => sb.from('contacts').update(payload).eq('id', contact.id).select('id'))
      toast.show('Contacto guardado', 'success'); setContact(null); contacts.reload()
    } catch (e) { fail(e) }
  }
  const removeContact = async (ct: Contact) => {
    if (!window.confirm(`¿Eliminar el contacto ${ct.name}?`)) return
    try { await write((sb) => sb.from('contacts').delete().eq('id', ct.id).select('id'), 'No se eliminó'); contacts.reload() } catch (e) { fail(e) }
  }

  const addActivity = async (v: ActivityValues) => {
    try {
      await write((sb) => sb.from('activities').insert({
        client_id: id, kind: v.kind, subject: v.subject.trim(), notes: v.notes.trim() || null,
        due_at: localToISO(v.due_at), done_at: v.due_at ? null : new Date().toISOString(), owner_id: v.owner_id || me,
      }).select('id'))
      toast.show(v.due_at ? 'Seguimiento programado' : 'Actividad registrada', 'success'); activities.reload()
    } catch (e) { fail(e) }
  }
  const markDone = async (a: Activity) => {
    try { await write((sb) => sb.from('activities').update({ done_at: new Date().toISOString() }).eq('id', a.id).select('id')); activities.reload() } catch (e) { fail(e) }
  }
  const removeActivity = async (a: Activity) => {
    if (!window.confirm(`¿Eliminar «${a.subject}»?`)) return
    try { await write((sb) => sb.from('activities').delete().eq('id', a.id).select('id'), 'No se eliminó'); activities.reload() } catch (e) { fail(e) }
  }

  const saveOpp = async (values: Record<string, unknown>) => {
    try {
      if (opp === 'new') await write((sb) => sb.from('opportunities').insert({ ...values, client_id: id }).select('id'))
      else if (opp) await write((sb) => sb.from('opportunities').update(values).eq('id', opp.id).select('id'))
      toast.show('Oportunidad guardada', 'success'); setOpp(null); opps.reload()
    } catch (e) { fail(e) }
  }

  const pending = (activities.data ?? []).filter((a) => !a.done_at && a.due_at).sort((a, b) => String(a.due_at).localeCompare(String(b.due_at)))
  const history = (activities.data ?? []).filter((a) => a.done_at || !a.due_at)
  const now = new Date().toISOString()

  return (
    <AdminPage
      title={c.name}
      description={[c.business_name, c.kind && clientKinds[c.kind]].filter(Boolean).join(' · ')}
      actions={<>
        {waConv.data?.[0] && <Button variant="outline" size="sm" to={`/admin/whatsapp/${waConv.data[0].id}`} iconLeft={<MessageCircle size={16} />}>Conversación{waConv.data[0].unread > 0 ? ` (${waConv.data[0].unread})` : ''}</Button>}
        {c.phone && <Button variant="whatsapp" size="sm" href={waLink(`Hola ${c.name.split(" ")[0]},`, toWa(c.phone))} external iconLeft={<MessageCircle size={16} />}>WhatsApp</Button>}
        {canEdit && <Button variant="outline" size="sm" onClick={() => setEditingClient(true)} iconLeft={<Pencil size={16} />}>Editar</Button>}
      </>}
    >
      <p><Link to="/admin/clientes">← Clientes</Link></p>

      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="c-info">
          <h2 id="c-info">Datos <StatusBadge map={clientStatus} value={c.status} /></h2>
          <dl className="adm-dl">
            <div><dt>Teléfono</dt><dd>{c.phone ?? '—'}</dd></div>
            <div><dt>Correo</dt><dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : '—'}</dd></div>
            <div><dt>RNC / cédula</dt><dd>{formatRnc(c.rnc)}</dd></div>
            <div><dt>Tipo de negocio</dt><dd>{c.business_type ?? '—'}</dd></div>
            <div><dt>Ubicación</dt><dd>{[c.address, c.city].filter(Boolean).join(', ') || '—'}</dd></div>
            <div><dt>Web</dt><dd>{c.website ? <a href={c.website} target="_blank" rel="noopener noreferrer">{c.website}</a> : '—'}</dd></div>
            <div><dt>Origen</dt><dd>{c.source ?? '—'}</dd></div>
            <div><dt>Cliente desde</dt><dd>{formatDate(c.created_at.slice(0, 10))}</dd></div>
            <div>
              <dt>Responsable</dt>
              <dd>{canEdit ? (
                <label className="adm-inline-select"><span className="sr-only">Responsable</span>
                  <select value={c.owner_id ?? ''} onChange={(e) => void setOwner(e.target.value)}>
                    <option value="">Sin asignar</option>
                    {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
              ) : nameOf(c.owner_id)}</dd>
            </div>
          </dl>
          {c.notes && <p className="adm-prewrap adm-muted">{c.notes}</p>}

          <div className="adm-tags" aria-label="Etiquetas">
            {(tags.data ?? []).filter((t) => assigned.has(t.id)).map((t) => (
              <span key={t.id} className={`adm-tag is-${t.color}`}>{t.name}
                {canEdit && <button type="button" onClick={() => void toggleTag(t.id)} aria-label={`Quitar etiqueta ${t.name}`}><X size={12} /></button>}
              </span>
            ))}
            {assigned.size === 0 && <span className="adm-muted">Sin etiquetas</span>}
          </div>
          {canEdit && (
            <div className="adm-inline-form">
              <Input label="Añadir etiqueta" list="tag-list" value={newTag} maxLength={40} onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void createTag() } }} />
              <datalist id="tag-list">{(tags.data ?? []).filter((t) => !assigned.has(t.id)).map((t) => <option key={t.id} value={t.name}>{tagColors[t.color]}</option>)}</datalist>
              <Button variant="outline" onClick={() => void createTag()} disabled={!newTag.trim() || (!canCreate && !(tags.data ?? []).some((t) => t.name.toLowerCase() === newTag.trim().toLowerCase()))}>Añadir</Button>
            </div>
          )}
        </section>

        <section className="adm-panel" aria-labelledby="c-contacts">
          <div className="adm-panel__head">
            <h2 id="c-contacts">Contactos</h2>
            {canCreate && <Button size="sm" variant="outline" iconLeft={<Plus size={16} />} onClick={() => setContact('new')}>Contacto</Button>}
          </div>
          {contacts.error ? <p className="adm-alert">{contacts.error}</p> : !contacts.data ? <Skeleton lines={2} /> : contacts.data.length === 0 ? <p className="adm-muted">Sin contactos. Añade a la persona con la que tratas.</p> : (
            <ul className="adm-list">
              {contacts.data.map((ct) => (
                <li key={ct.id}>
                  <span>
                    <strong>{ct.name}</strong>{ct.is_primary && <> <Badge tone="accent"><Star size={11} aria-hidden="true" /> Principal</Badge></>}
                    <br /><small className="adm-muted">{[ct.position, ct.phone, ct.email].filter(Boolean).join(' · ') || '—'}</small>
                  </span>
                  <span className="cluster">
                    {ct.phone && <a className="icon-btn" href={waLink('Hola,', toWa(ct.phone))} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${ct.name}`}><MessageCircle size={16} /></a>}
                    {canEdit && <button type="button" className="icon-btn" onClick={() => setContact(ct)} aria-label={`Editar ${ct.name}`}><Pencil size={16} /></button>}
                    {canDelete && <button type="button" className="icon-btn" onClick={() => void removeContact(ct)} aria-label={`Eliminar ${ct.name}`}><Trash2 size={16} /></button>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="adm-panel" aria-labelledby="c-act">
        <h2 id="c-act">Seguimientos y actividad</h2>
        {canCreate && <ActivityForm team={team} me={me} onSubmit={addActivity} />}
        {activities.error ? <p className="adm-alert">{activities.error}</p> : !activities.data ? <Skeleton lines={3} /> : (
          <>
            {pending.length > 0 && (
              <ul className="adm-list" aria-label="Seguimientos pendientes">
                {pending.map((a) => (
                  <li key={a.id} className={a.due_at! < now ? 'is-overdue' : undefined}>
                    <span>
                      <Badge tone={a.due_at! < now ? 'danger' : 'warning'}>{a.due_at! < now ? 'Vencido' : 'Pendiente'}</Badge>{' '}
                      <strong>{a.subject}</strong> <small className="adm-muted">· {activityKinds[a.kind]} · {dt(a.due_at!)} · {nameOf(a.owner_id)}</small>
                      {a.notes && <><br /><small className="adm-muted adm-prewrap">{a.notes}</small></>}
                    </span>
                    <span className="cluster">
                      {canEdit && <Button size="sm" variant="outline" iconLeft={<Check size={14} />} onClick={() => void markDone(a)}>Hecho</Button>}
                      {canDelete && <button type="button" className="icon-btn" onClick={() => void removeActivity(a)} aria-label={`Eliminar ${a.subject}`}><Trash2 size={16} /></button>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {history.length === 0 && pending.length === 0 ? <p className="adm-muted">Sin actividad todavía. Registra llamadas, mensajes y reuniones para tener el historial completo.</p> : (
              <ol className="adm-timeline" aria-label="Historial">
                {history.map((a) => (
                  <li key={a.id}>
                    <strong>{activityKinds[a.kind]}:</strong> {a.subject}
                    {a.notes && <p className="adm-prewrap adm-muted">{a.notes}</p>}
                    <br /><span className="adm-muted">{dt(a.done_at ?? a.created_at)} · {nameOf(a.owner_id)}</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </section>

      <section className="adm-panel" aria-labelledby="c-opps">
        <div className="adm-panel__head">
          <h2 id="c-opps">Oportunidades</h2>
          {canCreate && <Button size="sm" variant="outline" iconLeft={<Plus size={16} />} onClick={() => setOpp('new')}>Oportunidad</Button>}
        </div>
        {!opps.data ? <Skeleton lines={2} /> : opps.data.length === 0 ? <p className="adm-muted">Sin oportunidades.</p> : (
          <ul className="adm-list">
            {opps.data.map((o) => (
              <li key={o.id}>
                <span>{canEdit ? <button type="button" className="adm-linkbtn" onClick={() => setOpp(o)}>{o.title}</button> : o.title}
                  {o.lost_reason && <small className="adm-muted"> · {o.lost_reason}</small>}</span>
                <span className="cluster"><strong>{formatDOP(Number(o.value))}</strong><StatusBadge map={stageMap} value={o.stage} /></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="adm-grid-2">
        {can('cotizaciones.ver') && (
          <section className="adm-panel" aria-labelledby="c-quotes">
            <h2 id="c-quotes">Cotizaciones</h2>
            {!quotes.data ? <Skeleton lines={2} /> : quotes.data.length === 0 ? <p className="adm-muted">Sin cotizaciones.</p> : (
              <ul className="adm-list">
                {quotes.data.map((q) => (
                  <li key={q.id}>
                    <span><Link to={`/admin/cotizaciones/${q.id}`}>COT-{String(q.number).padStart(4, '0')}</Link> <small className="adm-muted">· {q.title} · {formatDate(q.issue_date)}</small></span>
                    <span className="cluster"><strong>{formatDOP(computeQuote(q.quotation_items, q.discount, q.tax_rate, q.deposit_percent).total)}</strong><StatusBadge map={quotationStatus} value={q.status} /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {can('proyectos.ver') && (
          <section className="adm-panel" aria-labelledby="c-proj">
            <h2 id="c-proj">Proyectos</h2>
            {!projects.data ? <Skeleton lines={2} /> : projects.data.length === 0 ? <p className="adm-muted">Sin proyectos.</p> : (
              <ul className="adm-list">
                {projects.data.map((p) => (
                  <li key={p.id}><span><Link to={`/admin/proyectos/${p.id}`}>{p.name}</Link></span><StatusBadge map={projectStatus} value={p.status} /></li>
                ))}
              </ul>
            )}
          </section>
        )}
        {can('soporte.ver') && (
          <section className="adm-panel" aria-labelledby="c-tk">
            <h2 id="c-tk">Soporte</h2>
            {!tickets.data ? <Skeleton lines={2} /> : tickets.data.length === 0 ? <p className="adm-muted">Sin tickets.</p> : (
              <ul className="adm-list">
                {tickets.data.map((t) => (
                  <li key={t.id}><span><Link to={`/admin/soporte/${t.id}`}>{ticketCode(t.number)}</Link> <small className="adm-muted">{t.subject}</small></span><StatusBadge map={ticketStatus} value={t.status} /></li>
                ))}
              </ul>
            )}
          </section>
        )}
        {can('usuarios.ver') && <PortalAccess clientId={id} clientName={c.name} phone={c.phone} email={c.email} />}
        {can('facturacion.ver') && (
          <section className="adm-panel" aria-labelledby="c-inv">
            <h2 id="c-inv">Facturas</h2>
            {!invoices.data ? <Skeleton lines={2} /> : invoices.data.length === 0 ? <p className="adm-muted">Sin facturas.</p> : (
              <>
                <ul className="adm-list">
                  {invoices.data.map((f) => (
                    <li key={f.invoice_id}>
                      <span><Link to={`/admin/facturas/${f.invoice_id}`}>{f.status === 'borrador' ? 'Borrador' : invoiceCode(f.number)}</Link> <small className="adm-muted">{f.title}</small> <StatusBadge map={invoicePaymentStatus} value={f.payment_status} /></span>
                      <strong>{formatDOP(Number(f.total))}</strong>
                    </li>
                  ))}
                </ul>
                <p className="adm-muted">Saldo pendiente: <strong>{formatDOP(invoices.data.filter((f) => f.status === 'emitida').reduce((s, f) => s + Number(f.balance), 0))}</strong></p>
              </>
            )}
            {can('facturacion.crear') && <Button size="sm" variant="outline" to={`/admin/facturas?cliente=${id}`}>Ver o crear facturas</Button>}
          </section>
        )}
        {can('finanzas.ver') && (
          <section className="adm-panel" aria-labelledby="c-pay">
            <h2 id="c-pay">Pagos recibidos</h2>
            {!payments.data ? <Skeleton lines={2} /> : payments.data.length === 0 ? <p className="adm-muted">Sin pagos registrados a nombre de este cliente.</p> : (
              <>
                <ul className="adm-list">
                  {payments.data.map((t) => <li key={t.id}><span>{formatDate(t.date)} <small className="adm-muted">· {t.description ?? 'Pago'}</small></span><strong>{formatDOP(Number(t.amount))}</strong></li>)}
                </ul>
                <p className="adm-muted">Total: <strong>{formatDOP(payments.data.reduce((s, t) => s + Number(t.amount), 0))}</strong></p>
              </>
            )}
          </section>
        )}
        <section className="adm-panel" aria-labelledby="c-leads">
          <h2 id="c-leads">Solicitudes de origen</h2>
          {!leads.data ? <Skeleton lines={2} /> : leads.data.length === 0 ? <p className="adm-muted">Este cliente no llegó por la web.</p> : (
            <ul className="adm-list">
              {leads.data.map((l) => <li key={l.id}><span>{formatDate(l.created_at.slice(0, 10))} <small className="adm-muted">· {l.source}</small></span><StatusBadge map={leadStatus} value={l.status} /></li>)}
            </ul>
          )}
        </section>
      </div>

      <Modal open={editingClient} onClose={() => setEditingClient(false)} title="Editar cliente" size="lg">
        {editingClient && <RecordForm fields={clientFields()} initial={toFormValues(clientFields(), { ...c, rnc: c.rnc ?? '' })} onSubmit={saveClient} onCancel={() => setEditingClient(false)} />}
      </Modal>
      <Modal open={contact !== null} onClose={() => setContact(null)} title={contact === 'new' ? 'Nuevo contacto' : 'Editar contacto'} size="md">
        {contact !== null && <ContactForm initial={contact === 'new' ? null : contact} onSubmit={saveContact} onCancel={() => setContact(null)} />}
      </Modal>
      <Modal open={opp !== null} onClose={() => setOpp(null)} title={opp === 'new' ? 'Nueva oportunidad' : 'Editar oportunidad'} size="lg">
        {opp !== null && <OpportunityForm initial={opp === 'new' ? { owner_id: c.owner_id ?? me } : opp} fixedClientId={id} team={team} onSubmit={saveOpp} onCancel={() => setOpp(null)} />}
      </Modal>
    </AdminPage>
  )
}

interface ContactValues { name: string; position: string; phone: string; email: string; notes: string; is_primary: boolean }
function ContactForm({ initial, onSubmit, onCancel }: { initial: Contact | null; onSubmit: (v: ContactValues) => Promise<void>; onCancel: () => void }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ContactValues>({
    defaultValues: { name: initial?.name ?? '', position: initial?.position ?? '', phone: initial?.phone ?? '', email: initial?.email ?? '', notes: initial?.notes ?? '', is_primary: initial?.is_primary ?? false },
  })
  return (
    <form className="adm-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="adm-form__grid">
        <Input label="Nombre" required error={errors.name?.message} {...register('name', { required: 'Escribe el nombre', minLength: { value: 2, message: 'Mínimo 2 caracteres' }, maxLength: { value: 120, message: 'Máximo 120' } })} />
        <Input label="Cargo" {...register('position', { maxLength: { value: 80, message: 'Máximo 80' } })} />
        <Input label="Teléfono / WhatsApp" type="tel" {...register('phone', { maxLength: { value: 25, message: 'Máximo 25' } })} />
        <Input label="Correo" type="email" error={errors.email?.message} {...register('email', { validate: (v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || 'Correo no válido' })} />
        <Textarea className="adm-form__full" label="Notas" rows={2} {...register('notes', { maxLength: { value: 2000, message: 'Demasiado largo' } })} />
        <Checkbox className="adm-form__full" label="Contacto principal" description="Solo uno por cliente; el anterior deja de serlo." {...register('is_primary')} />
      </div>
      <div className="adm-form__actions">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={isSubmitting}>Guardar</Button>
      </div>
    </form>
  )
}

export interface ActivityValues { kind: string; subject: string; notes: string; due_at: string; owner_id: string }
/** Registrar algo que pasó (sin fecha) o programar un seguimiento (con fecha) */
export function ActivityForm({ team, me, onSubmit }: { team: { id: string; name: string }[]; me: string | null; onSubmit: (v: ActivityValues) => Promise<void> }) {
  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm<ActivityValues>({ defaultValues: { kind: 'llamada', subject: '', notes: '', due_at: '', owner_id: me ?? '' } })
  const scheduled = !!useWatch({ control, name: 'due_at' })
  return (
    <form className="adm-form adm-activity-form" onSubmit={handleSubmit(async (v) => { await onSubmit(v); reset({ kind: v.kind, subject: '', notes: '', due_at: '', owner_id: v.owner_id }) })} noValidate>
      <div className="adm-form__grid">
        <Select label="Tipo" options={toOptions(activityKinds)} {...register('kind')} />
        <Input label="Asunto" required placeholder="Ej.: Llamar para enviar la propuesta" error={errors.subject?.message}
          {...register('subject', { required: 'Escribe el asunto', minLength: { value: 2, message: 'Mínimo 2 caracteres' }, maxLength: { value: 200, message: 'Máximo 200' } })} />
        <Input label="Recordarme el" type="datetime-local" hint="Déjalo vacío para registrar algo que ya pasó." {...register('due_at')} />
        <Select label="Responsable" options={team.map((t) => ({ value: t.id, label: t.name }))} placeholder="Yo" {...register('owner_id')} />
        <Textarea className="adm-form__full" label="Notas" rows={2} {...register('notes', { maxLength: { value: 4000, message: 'Demasiado largo' } })} />
      </div>
      <div className="adm-form__actions">
        <Button type="submit" loading={isSubmitting}>{scheduled ? 'Programar seguimiento' : 'Registrar actividad'}</Button>
      </div>
    </form>
  )
}
