import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Send } from 'lucide-react'
import { Button, ErrorState, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { StatusBadge } from '@/features/admin/components/AdminPage'
import { mutate, useQuery } from '@/features/admin/lib/data'
import { ticketCategories, ticketStatus, toOptions } from '@/features/admin/lib/labels'
import { ticketCode } from '@/features/admin/pages/SupportPage'
import type { PortalOverview } from './types'

interface PortalTicket {
  id: string; number: number; subject: string; status: string; category: string; created_at: string
  project: { id: string; name: string } | null
  messages: { from_client: boolean; body: string; created_at: string; author: string }[]
}
const when = (iso: string) => new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })

/** Conversación de una solicitud: el cliente ve las respuestas del equipo, nunca las notas internas */
export function PortalTicketPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const t = useQuery<PortalTicket>((sb) => sb.rpc('portal_ticket', { p_id: id }), [id])
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  if (t.error) return <ErrorState message={t.error} onRetry={t.reload} />
  if (!t.data) return <Skeleton height={60} lines={5} />
  const d = t.data
  const reply = async () => {
    if (!body.trim()) return
    setBusy(true)
    try {
      await mutate((sb) => sb.rpc('portal_reply_ticket', { p_id: id, p_body: body.trim().slice(0, 4000) }))
      setBody(''); toast.show('Mensaje enviado', 'success'); t.reload()
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(false) }
  }
  return (
    <div className="stack ptl-stack">
      <Button to="/portal" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} />}>Volver</Button>
      <header>
        <h1>{d.subject}</h1>
        <div className="cluster"><StatusBadge map={ticketStatus} value={d.status} /><span className="adm-muted">{ticketCode(d.number)} · {ticketCategories[d.category]}{d.project ? ` · ${d.project.name}` : ''}</span></div>
      </header>
      <section className="adm-panel" aria-label="Conversación">
        <ol className="adm-chat">
          {d.messages.map((m, n) => (
            <li key={n} className={m.from_client ? 'is-mine' : 'is-other'}>
              <p className="adm-chat__meta">{m.author} · {when(m.created_at)}</p>
              <p className="adm-prewrap">{m.body}</p>
            </li>
          ))}
        </ol>
        {d.status === 'cerrado' ? <p className="adm-muted">Esta solicitud está cerrada. Si necesitas algo más, abre una nueva.</p> : (
          <form className="adm-form" onSubmit={(e) => { e.preventDefault(); void reply() }}>
            <Textarea label="Tu mensaje" rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} />
            <div className="cluster"><Button type="submit" iconLeft={<Send size={16} />} loading={busy} disabled={!body.trim()}>Enviar</Button></div>
          </form>
        )}
      </section>
    </div>
  )
}

interface NewValues { subject: string; category: string; project: string; description: string }

export function PortalNewTicketPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const ov = useQuery<PortalOverview>((sb) => sb.rpc('portal_overview'), [])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<NewValues>({ defaultValues: { subject: '', category: 'consulta', project: '', description: '' } })
  const submit = async (v: NewValues) => {
    try {
      const newId = await mutate<string>((sb) => sb.rpc('portal_create_ticket', { p_subject: v.subject.trim(), p_description: v.description.trim(), p_category: v.category, p_project: v.project || null }))
      toast.show('Recibimos tu solicitud', 'success')
      if (newId) navigate(`/portal/soporte/${newId}`)
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  return (
    <div className="stack ptl-stack">
      <Button to="/portal" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} />}>Volver</Button>
      <header>
        <h1>Nueva solicitud</h1>
        <p className="adm-muted">Cuéntanos qué necesitas. Te responderemos aquí; si es urgente, también puedes escribirnos por WhatsApp.</p>
      </header>
      <form className="adm-panel adm-form" onSubmit={handleSubmit(submit)} noValidate>
        <div className="adm-form__grid">
          <Input label="Asunto" className="adm-form__full" required error={errors.subject?.message}
            {...register('subject', { required: 'Escribe un asunto', minLength: { value: 3, message: 'Mínimo 3 caracteres' }, maxLength: { value: 160, message: 'Máximo 160 caracteres' } })} />
          <Select label="Tipo" options={toOptions(ticketCategories)} {...register('category')} hint="«Algo no funciona» se atiende con prioridad." />
          <Select label="Proyecto" placeholder="General" options={(ov.data?.projects ?? []).map((p) => ({ value: p.id, label: p.name }))} {...register('project')} />
          <Textarea label="Detalles" className="adm-form__full" required rows={6} error={errors.description?.message}
            hint="Qué pasa, en qué página y desde cuándo. Si tienes capturas, envíalas por WhatsApp."
            {...register('description', { required: 'Cuéntanos qué necesitas', minLength: { value: 5, message: 'Mínimo 5 caracteres' }, maxLength: { value: 4000, message: 'Máximo 4 000 caracteres' } })} />
        </div>
        <div className="adm-form__actions"><Button type="submit" loading={isSubmitting}>Enviar solicitud</Button></div>
      </form>
    </div>
  )
}
