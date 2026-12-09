import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarCheck } from 'lucide-react'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { textField, phoneField, optionalText } from '@/utils/validation'
import { waLink, waMessage } from '@/services/whatsapp'
import { toISODate } from '@/utils/format'
import { WhatsAppIcon } from './WhatsAppIcon'
import './business.css'

interface BookingFormProps {
  services: string[]
  slots: string[]
  whatsappPhone: string
  businessName: string
  serviceLabel?: string
  submitLabel?: string
  /** Días de la semana cerrados (0 = domingo) */
  closedDays?: number[]
  /** Campo extra opcional, p. ej. número de personas en un restaurante */
  partySize?: boolean
}

/**
 * Solicitud de cita/reserva. Valida fecha futura y días cerrados y genera el mensaje
 * de WhatsApp. No confirma la cita automáticamente: el negocio responde por WhatsApp.
 */
export function BookingForm({ services, slots, whatsappPhone, businessName, serviceLabel = 'Servicio', submitLabel = 'Solicitar cita', closedDays = [], partySize }: BookingFormProps) {
  const today = toISODate(new Date())
  const schema = z.object({
    name: textField('tu nombre', { max: 80 }),
    phone: phoneField,
    service: z.string().min(1, `Elige ${serviceLabel.toLowerCase()}`),
    date: z.string().min(1, 'Elige una fecha')
      .refine((d) => d >= today, 'La fecha no puede ser pasada')
      .refine((d) => !closedDays.includes(new Date(`${d}T12:00:00`).getDay()), 'Ese día está cerrado'),
    time: z.string().min(1, 'Elige una hora'),
    people: partySize ? z.coerce.number<string>().int().min(1, 'Mínimo 1').max(30, 'Para grupos grandes escríbenos') : z.any().optional(),
    notes: optionalText(500),
  })
  type Data = z.output<typeof schema>
  const [done, setDone] = useState<Data | null>(null)
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof schema>, unknown, Data>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', phone: '', service: '', date: '', time: '', notes: '', people: partySize ? '2' : undefined },
  })

  if (done) {
    const msg = waMessage(`Hola ${businessName}, quiero solicitar una cita.`, [
      ['Nombre', done.name], ['Teléfono', done.phone], [serviceLabel, done.service], ['Fecha', done.date], ['Hora', done.time],
      ['Personas', partySize ? String(done.people) : undefined], ['Notas', done.notes],
    ])
    return (
      <div className="form-success" role="status">
        <CalendarCheck size={40} aria-hidden="true" />
        <h3>Solicitud lista</h3>
        <p>Envíala por WhatsApp para que {businessName} confirme la disponibilidad.</p>
        <a className="btn btn--whatsapp btn--lg" href={waLink(msg, whatsappPhone)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={20} /> <span>Enviar por WhatsApp</span></a>
        <button type="button" className="text-link" onClick={() => setDone(null)}>Cambiar datos</button>
      </div>
    )
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit(setDone)} noValidate>
      <Input label="Nombre" required autoComplete="name" {...register('name')} error={errors.name?.message} />
      <Input label="Teléfono" required type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} error={errors.phone?.message} />
      <Select label={serviceLabel} required options={services} placeholder="Selecciona…" {...register('service')} error={errors.service?.message} />
      {partySize && <Input label="Personas" required type="number" min={1} max={30} {...register('people')} error={errors.people?.message as string | undefined} />}
      <Input label="Fecha" required type="date" min={today} {...register('date')} error={errors.date?.message} />
      <Select label="Hora" required options={slots} placeholder="Selecciona…" {...register('time')} error={errors.time?.message} />
      <Textarea className="form-grid__full" label="Notas" rows={3} hint="Opcional" {...register('notes')} error={errors.notes?.message} />
      <div className="form-grid__full"><Button type="submit" size="lg" block>{submitLabel}</Button></div>
    </form>
  )
}
