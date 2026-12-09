import { studio, type SectionToggles, type TemplateBusiness } from '../shared'

export type BarberSection = 'services' | 'cuts' | 'team' | 'booking' | 'location'

export interface BarberConfig {
  business: TemplateBusiness
  sections?: SectionToggles<BarberSection>
  hero: { title: string; highlight: string; text: string }
  services: { name: string; duration: string; price: number; popular?: boolean }[]
  cuts: { name: string; color: string }[]
  team: { name: string; specialty: string }[]
  booking: { slots: string[]; closedDays: number[]; note: string }
}

/** Configuración de DEMO: barbería ficticia, precios ilustrativos */
export const barberDemo: BarberConfig = {
  business: {
    name: 'Filo Barber Club',
    tagline: 'Cortes precisos, sin esperas',
    whatsapp: studio.whatsapp,
    phoneDisplay: '(809) 000-0000',
    address: 'Av. Ejemplo 45, Santiago',
    hours: [{ days: 'Lunes a sábado', time: '9:00 a. m. – 8:00 p. m.' }, { days: 'Domingo', time: '9:00 a. m. – 2:00 p. m.' }],
  },
  hero: { title: 'Tu corte,', highlight: 'a tu hora', text: 'Reserva en 30 segundos, llega a tu turno y sal listo. Sin filas.' },
  services: [
    { name: 'Corte clásico', duration: '30 min', price: 400 },
    { name: 'Fade / degradado', duration: '40 min', price: 500, popular: true },
    { name: 'Corte + barba', duration: '60 min', price: 750, popular: true },
    { name: 'Perfilado de barba', duration: '20 min', price: 300 },
    { name: 'Corte niño', duration: '30 min', price: 350 },
    { name: 'Diseño / freestyle', duration: '+15 min', price: 200 },
  ],
  cuts: [
    { name: 'Low fade', color: '#2b2b2b' }, { name: 'Crop texturizado', color: '#3a3a3a' }, { name: 'Taper', color: '#242424' },
    { name: 'Buzz cut', color: '#333' }, { name: 'Barba esculpida', color: '#2e2e2e' }, { name: 'Diseño freestyle', color: '#272727' },
  ],
  team: [
    { name: 'Barbero 1', specialty: 'Fades y diseños' },
    { name: 'Barbero 2', specialty: 'Barba y afeitado' },
    { name: 'Barbero 3', specialty: 'Cortes clásicos' },
  ],
  booking: { slots: ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'], closedDays: [], note: 'Llega 5 minutos antes. Si no puedes venir, avísanos por WhatsApp para liberar el turno.' },
}
