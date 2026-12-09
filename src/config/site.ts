import type { SiteConfig } from '@/types'

/**
 * Datos comerciales del estudio. ÚNICA fuente para nombre, contacto y URL pública.
 * Los componentes reutilizables nunca deben contener estos valores escritos a mano.
 *
 * - whatsapp: código de país + número, sin símbolos.
 * - email: déjalo vacío ('') si aún no tienes un correo profesional; se oculta en el sitio.
 * - socials: solo perfiles reales.
 */
export const site: SiteConfig = {
  name: 'Bryan Jiménez | Web Studio',
  shortName: 'Web Studio',
  legalName: 'Bryan Jiménez',
  owner: 'Bryan Jiménez',
  tagline: 'Diseño web y sistemas a medida para negocios en República Dominicana',
  description:
    'Diseño y desarrollo de páginas web, tiendas online y sistemas web para negocios en República Dominicana. Sitios rápidos, optimizados para Google y conectados a WhatsApp. Paquetes desde RD$4,500.',
  url: (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') || 'https://web-studio-pied-six.vercel.app',
  locale: 'es_DO',
  language: 'es',
  country: 'República Dominicana',
  currency: 'DOP',
  whatsapp: '18094050662',
  phoneDisplay: '+1 (809) 405-0662',
  email: '',
  socials: [{ label: 'GitHub', url: 'https://github.com/BryanJP19' }],
  ogImage: '/og-image.png',
}
