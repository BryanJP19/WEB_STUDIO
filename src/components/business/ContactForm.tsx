import { useState } from 'react'
import { Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, Send } from 'lucide-react'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { textField, phoneField, optionalEmail, optionalText } from '@/utils/validation'
import { waLink, waMessage } from '@/services/whatsapp'
import { newRequestId, type LeadResult } from '@/services/leads'
import { WhatsAppIcon } from './WhatsAppIcon'
import './business.css'

export const contactSchema = z.object({
  name: textField('tu nombre', { max: 80 }),
  phone: phoneField,
  email: optionalEmail,
  topic: optionalText(80),
  message: textField('tu mensaje', { min: 10, max: 1500 }),
  /** Campo trampa para bots: debe quedar vacío */
  website: z.string().optional(),
})
export type ContactData = z.output<typeof contactSchema>

interface ContactFormProps {
  whatsappPhone: string
  /** Primera línea del mensaje de WhatsApp */
  whatsappIntro: string
  topics?: string[]
  /** Registro opcional en el backend. Si no se pasa, solo se ofrece WhatsApp. */
  onLead?: (data: ContactData, requestId: string) => Promise<LeadResult>
  origin?: string
}

/**
 * Formulario de contacto validado (Zod). Tras enviarse muestra la confirmación y un botón
 * real para abrir WhatsApp con el resumen (los navegadores bloquean ventanas abiertas tras esperar).
 */
export function ContactForm({ whatsappPhone, whatsappIntro, topics, onLead, origin = 'formulario-contacto' }: ContactFormProps) {
  const [requestId] = useState(newRequestId)
  const [result, setResult] = useState<{ data: ContactData; lead?: LeadResult } | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof contactSchema>, unknown, ContactData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', phone: '', email: '', topic: '', message: '', website: '' },
  })

  const onSubmit = async (data: ContactData) => {
    if (data.website) { setResult({ data }); return } // bot: no se registra nada
    const lead = onLead ? await onLead(data, requestId) : undefined
    setResult({ data, lead })
  }

  if (result) {
    const { data, lead } = result
    const msg = waMessage(whatsappIntro, [['Nombre', data.name], ['Teléfono', data.phone], ['Correo', data.email], ['Tema', data.topic], ['Mensaje', data.message]])
    return (
      <div className="form-success" role="status">
        <CheckCircle2 size={40} aria-hidden="true" />
        <h3>¡Gracias, {data.name.split(' ')[0]}!</h3>
        {lead?.stored
          ? <p>Recibimos tu mensaje. Te responderemos por WhatsApp o correo. Si quieres una respuesta más rápida, envíanos el resumen:</p>
          : <p>Para completar tu solicitud, envíanos el resumen por WhatsApp (se abre con el mensaje ya escrito):</p>}
        {lead && !lead.stored && lead.reason === 'error' && <p className="form-success__warn">No pudimos guardar el mensaje en nuestro sistema; WhatsApp es la vía segura en este momento.</p>}
        <a className="btn btn--whatsapp btn--lg" href={waLink(msg, whatsappPhone)} target="_blank" rel="noopener noreferrer" data-origen={origin}>
          <WhatsAppIcon size={20} /> <span>Enviar por WhatsApp</span>
        </a>
      </div>
    )
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Input label="Nombre" required autoComplete="name" {...register('name')} error={errors.name?.message} />
      <Input label="Teléfono / WhatsApp" required type="tel" autoComplete="tel" inputMode="tel" placeholder="809 555 1234" {...register('phone')} error={errors.phone?.message} />
      <Input label="Correo electrónico" type="email" autoComplete="email" hint="Opcional" {...register('email')} error={errors.email?.message} />
      {topics && <Select label="¿Sobre qué quieres hablar?" options={topics} placeholder="Selecciona…" {...register('topic')} error={errors.topic?.message} />}
      <Textarea className="form-grid__full" label="Mensaje" required rows={5} placeholder="Cuéntanos sobre tu negocio y lo que necesitas" {...register('message')} error={errors.message?.message} />
      <div className="hp" aria-hidden="true"><label>No llenar<input tabIndex={-1} autoComplete="off" {...register('website')} /></label></div>
      <div className="form-grid__full form-actions">
        <Button type="submit" size="lg" loading={isSubmitting} iconRight={<Send size={18} />}>Enviar mensaje</Button>
        <p className="form-note">Usamos tus datos solo para responder tu solicitud. Ver <Link to="/politica-de-privacidad">política de privacidad</Link>.</p>
      </div>
    </form>
  )
}
