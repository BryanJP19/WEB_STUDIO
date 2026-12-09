import { studio, type SectionToggles, type TemplateBusiness } from '../shared'

export type DentalSection = 'treatments' | 'why' | 'insurance' | 'booking' | 'location' | 'faq'

export interface DentalConfig {
  business: TemplateBusiness
  sections?: SectionToggles<DentalSection>
  hero: { title: string; text: string; badges: string[] }
  treatments: { name: string; text: string; duration: string; category: string }[]
  why: { title: string; text: string }[]
  insurance: string[]
  booking: { slots: string[]; closedDays: number[] }
  faqs: { q: string; a: string }[]
}

/** Configuración de DEMO: clínica ficticia */
export const dentalDemo: DentalConfig = {
  business: {
    name: 'Clínica Sonrisa Clara',
    tagline: 'Odontología general y estética',
    whatsapp: studio.whatsapp,
    phoneDisplay: '(809) 000-0000',
    address: 'Calle Ejemplo 25, Santiago',
    hours: [{ days: 'Lunes a viernes', time: '8:00 a. m. – 6:00 p. m.' }, { days: 'Sábados', time: '8:00 a. m. – 12:00 m.' }],
  },
  hero: {
    title: 'Cuidamos tu sonrisa con calma y sin prisas',
    text: 'Atención odontológica para toda la familia. Solicita tu cita en línea y te confirmamos por WhatsApp.',
    badges: ['Citas en línea', 'Niños y adultos', 'Plan de tratamiento por escrito'],
  },
  treatments: [
    { name: 'Limpieza profunda', text: 'Eliminación de sarro y placa para encías sanas.', duration: '45 min', category: 'Prevención' },
    { name: 'Blanqueamiento', text: 'Aclarado de varios tonos cuidando el esmalte.', duration: '60 min', category: 'Estética' },
    { name: 'Endodoncia', text: 'Tratamiento de conductos para conservar la pieza.', duration: '60–90 min', category: 'Tratamiento' },
    { name: 'Ortodoncia', text: 'Brackets y alineadores con seguimiento mensual.', duration: 'Consulta 30 min', category: 'Tratamiento' },
    { name: 'Odontopediatría', text: 'Atención especial para niños en un ambiente amable.', duration: '30 min', category: 'Prevención' },
    { name: 'Carillas', text: 'Diseño de sonrisa a la medida de tu rostro.', duration: 'Según caso', category: 'Estética' },
  ],
  why: [
    { title: 'Diagnóstico claro', text: 'Te explicamos cada opción y su costo antes de empezar.' },
    { title: 'Esterilización rigurosa', text: 'Protocolos de bioseguridad en cada consulta.' },
    { title: 'Horarios flexibles', text: 'Citas en la mañana, la tarde y los sábados.' },
  ],
  insurance: ['Seguro A', 'Seguro B', 'Seguro C', 'Pago directo'],
  booking: { slots: ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'], closedDays: [0] },
  faqs: [
    { q: '¿Atienden emergencias?', a: 'Sí, escríbenos por WhatsApp y te indicamos la disponibilidad del día.' },
    { q: '¿Cuánto dura la primera consulta?', a: 'Alrededor de 30 minutos, incluye evaluación y plan de tratamiento.' },
  ],
}
