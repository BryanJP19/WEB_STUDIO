/**
 * Tipos comunes de las plantillas comerciales.
 * Cada plantilla recibe un objeto de configuración (textos, contacto, secciones activas)
 * y NO contiene datos de clientes escritos dentro del componente.
 */
export interface TemplateBusiness {
  name: string
  tagline: string
  /** Número de WhatsApp (código de país + número) */
  whatsapp: string
  phoneDisplay: string
  email?: string
  address: string
  mapsUrl?: string
  hours: { days: string; time: string }[]
  socials?: { label: string; url: string }[]
}

/** Activa/desactiva secciones: { gallery: false } oculta la galería */
export type SectionToggles<K extends string> = Partial<Record<K, boolean>>

export const isOn = <K extends string>(toggles: SectionToggles<K> | undefined, key: K) => toggles?.[key] !== false

/** Número del estudio para las demos: así los botones funcionan y llegan a Web Studio */
export { site as studio } from '@/config/site'
