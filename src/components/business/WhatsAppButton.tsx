import { waLink } from '@/services/whatsapp'
import { WhatsAppIcon } from './WhatsAppIcon'
import './business.css'

interface WhatsAppButtonProps {
  phone: string
  message: string
  /** Texto accesible del botón */
  label?: string
  /** Origen para la analítica (atributo data-origen) */
  origin?: string
  /** floating = botón redondo fijo abajo a la derecha */
  variant?: 'floating' | 'inline'
}

export function WhatsAppButton({ phone, message, label = 'Escribir por WhatsApp', origin = 'boton-flotante', variant = 'floating' }: WhatsAppButtonProps) {
  const link = (
    <a className={variant === 'floating' ? 'wa-float no-print' : 'btn btn--whatsapp'} href={waLink(message, phone)} target="_blank" rel="noopener noreferrer"
       data-origen={origin} aria-label={variant === 'floating' ? label : undefined}>
      <WhatsAppIcon size={variant === 'floating' ? 30 : 20} />
      {variant === 'inline' && <span>{label}</span>}
    </a>
  )
  // El flotante va en un <aside> para que quede dentro de una región identificable
  return variant === 'floating' ? <aside aria-label="Contacto por WhatsApp">{link}</aside> : link
}
