import { services } from '@/data/services'
import { projects } from '@/data/projects'

/** Rutas públicas que se prerenderizan a HTML y se incluyen en el sitemap */
export const prerenderPaths = [
  '/',
  '/servicios',
  ...services.map((s) => `/servicios/${s.slug}`),
  '/portafolio',
  ...projects.map((p) => `/portafolio/${p.slug}`),
  '/plantillas',
  '/nosotros',
  '/contacto',
  '/solicitar-cotizacion',
  '/politica-de-privacidad',
  '/terminos-y-condiciones',
]
