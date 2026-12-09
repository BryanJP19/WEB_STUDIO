import { Code2, Mail, MessageCircle, Clock } from 'lucide-react'
import { Contact, type ContactChannel } from '@/components/sections'
import { ContactForm, type ContactData } from '@/components/business'
import { site } from '@/config/site'
import { submitLead } from '@/services/leads'
import { trackEvent } from '@/services/analytics'

const channels: ContactChannel[] = [
  { icon: MessageCircle, label: 'WhatsApp', value: site.phoneDisplay, href: `https://wa.me/${site.whatsapp}` },
  ...(site.email ? [{ icon: Mail, label: 'Correo', value: site.email, href: `mailto:${site.email}` }] : []),
  ...site.socials.map((s) => ({ icon: Code2, label: s.label, value: s.url.replace(/^https?:\/\//, ''), href: s.url })),
  { icon: Clock, label: 'Respuesta', value: 'Por WhatsApp, normalmente el mismo día hábil' },
]

export const contactTopics = ['Página web nueva', 'Tienda online', 'Sistema web', 'Mantenimiento', 'Automatización', 'Otro']

export async function sendContactLead(data: ContactData, requestId: string) {
  trackEvent('Formulario', { tipo: 'contacto' })
  return submitLead({ source: 'contacto', request_id: requestId, name: data.name, phone: data.phone, email: data.email || undefined, message: data.message, business_type: data.topic || undefined })
}

/** Sección de contacto del sitio (home y /contacto) */
export function SiteContact({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  return (
    <Contact
      id="contacto"
      tone="alt"
      headingLevel={headingLevel}
      eyebrow="Contacto"
      title="Hablemos de tu proyecto"
      lead="Cuéntanos qué necesitas. Te respondemos con una propuesta clara, sin compromiso."
      channels={channels}
      form={<ContactForm whatsappPhone={site.whatsapp} whatsappIntro="Hola Bryan, te escribo desde la web." topics={contactTopics} onLead={sendContactLead} />}
    />
  )
}
