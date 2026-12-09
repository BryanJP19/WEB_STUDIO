import type { MaintenancePlan, Package } from '@/types'

/**
 * CONFIGURACIÓN CENTRAL DE PRECIOS (en pesos dominicanos, DOP).
 * Cambia aquí y se actualizan: home, páginas de servicio, cotizador y WhatsApp.
 *
 * Las "limitaciones" y tiempos de entrega son una propuesta inicial basada en el alcance
 * de cada paquete: revísalas antes de publicarlas como condiciones comerciales.
 */
export const packages: Package[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 4500,
    summary: 'Tu negocio visible en Internet con una página de presentación profesional.',
    idealFor: 'Negocios que hoy solo tienen redes sociales y necesitan una página propia.',
    delivery: '3 a 5 días hábiles',
    features: [
      'Página única (one-page) con hasta 4 bloques de contenido',
      'Diseño adaptado a celular, tablet y computadora',
      'Botón directo a WhatsApp con mensaje preescrito',
      'Ubicación con Google Maps',
      'Enlaces a tus redes sociales',
      'Publicación en Vercel y configuración de tu dominio',
    ],
    limitations: [
      'Una sola página (sin páginas internas)',
      'Sin formulario de contacto ni galería extensa',
      'Sin panel para editar el contenido',
      'Contenido (textos y fotos) lo aporta el cliente',
      '1 ronda de ajustes tras la entrega',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    price: 8500,
    popular: true,
    summary: 'Sitio completo para presentar servicios y recibir solicitudes de clientes.',
    idealFor: 'Negocios establecidos que quieren captar clientes desde Google y WhatsApp.',
    delivery: '1 a 2 semanas',
    features: [
      'Hasta 5 secciones o páginas',
      'Galería de fotos y catálogo de servicios',
      'Formulario de contacto que llega a tu WhatsApp',
      'SEO básico: títulos, descripciones, sitemap y Google Search Console',
      'Integración con Google Maps y redes sociales',
      'Medición de visitas (Vercel Analytics)',
    ],
    limitations: [
      'Sin tienda online, pagos ni reservas automáticas',
      'Sin panel administrativo',
      'Hasta 5 secciones/páginas; las adicionales se cotizan',
      '2 rondas de ajustes tras la entrega',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 15000,
    priceMax: 25000,
    summary: 'Proyecto a medida con funcionalidades: catálogo, reservas o panel de contenido.',
    idealFor: 'Negocios que necesitan funciones específicas además de presencia web.',
    delivery: 'Según alcance (normalmente 2 a 4 semanas)',
    features: [
      'Sitio multipágina con diseño a medida',
      'Una funcionalidad principal: catálogo, sistema de reservas o panel para editar contenido',
      'SEO técnico y datos estructurados para Google',
      'Formularios con validación y registro de solicitudes',
      'Soporte prioritario durante el primer mes',
    ],
    limitations: [
      'El precio final depende del alcance acordado por escrito',
      'Pasarela de pagos, sistemas empresariales y automatizaciones se cotizan aparte',
      'Servicios externos (dominio, hosting de pago, licencias) no incluidos',
    ],
  },
]

export const maintenancePlans: MaintenancePlan[] = [
  {
    id: 'essential',
    name: 'Essential',
    price: 500,
    summary: 'Tu sitio seguro y respaldado.',
    features: ['Respaldo mensual', 'Revisión de seguridad y dependencias', 'Hasta 2 cambios menores de texto al mes'],
  },
  {
    id: 'business',
    name: 'Business',
    price: 1000,
    popular: true,
    summary: 'Contenido al día sin preocuparte.',
    features: ['Todo lo de Essential', 'Actualización de fotos, precios y servicios', 'Reporte mensual de visitas', 'Hasta 6 cambios al mes'],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 2000,
    from: true,
    summary: 'Acompañamiento continuo para sitios con funcionalidades.',
    features: ['Todo lo de Business', 'Cambios frecuentes de contenido', 'Soporte prioritario por WhatsApp', 'Monitoreo de formularios, reservas o catálogo'],
  },
]

/** Aclaración legal-comercial que se muestra junto a todos los precios */
export const pricingDisclaimer =
  'Dominio, hosting de pago, licencias y servicios externos (pasarelas de pago, correo profesional, APIs) pueden generar costes adicionales que se pagan directamente al proveedor.'

/* ────────────────────────────────────────────────────────────
 * REGLAS DEL COTIZADOR
 * Valores INICIALES de referencia: ajústalos según tu experiencia.
 * `kind: 'custom'` = no se suma al total; se marca "requiere evaluación".
 * ──────────────────────────────────────────────────────────── */

export type ProjectTypeId = 'landing' | 'corporate' | 'ecommerce' | 'webapp' | 'automation' | 'redesign'

export interface ProjectTypeRule {
  id: ProjectTypeId
  label: string
  description: string
  base: number
  /** Páginas incluidas en el precio base */
  includedPages: number
  /** Secciones incluidas en el precio base */
  includedSections: number
  /** El precio base es un mínimo orientativo, no un precio cerrado */
  baseIsMinimum?: boolean
}

export const projectTypes: ProjectTypeRule[] = [
  { id: 'landing', label: 'Landing page', description: 'Una página enfocada en una oferta o campaña', base: 4500, includedPages: 1, includedSections: 4 },
  { id: 'corporate', label: 'Página corporativa', description: 'Sitio de varias páginas para presentar tu empresa', base: 8500, includedPages: 5, includedSections: 15 },
  { id: 'redesign', label: 'Rediseño de sitio existente', description: 'Modernizar una web que ya tienes', base: 6500, includedPages: 3, includedSections: 10 },
  { id: 'ecommerce', label: 'Tienda online', description: 'Catálogo con carrito y pedidos', base: 15000, includedPages: 6, includedSections: 18, baseIsMinimum: true },
  { id: 'webapp', label: 'Sistema web / aplicación', description: 'Panel, gestión interna o aplicación a medida', base: 25000, includedPages: 5, includedSections: 15, baseIsMinimum: true },
  { id: 'automation', label: 'Automatización de procesos', description: 'Conectar herramientas y eliminar tareas manuales', base: 6000, includedPages: 0, includedSections: 0, baseIsMinimum: true },
]

export const businessTypes = [
  'Clínica o consultorio',
  'Restaurante o cafetería',
  'Barbería o salón',
  'Inmobiliaria',
  'Turismo y excursiones',
  'Tienda / comercio',
  'Servicios profesionales',
  'Taller o construcción',
  'Evento o marca personal',
  'Otro',
] as const

export const unitPrices = {
  /** Precio por página adicional sobre las incluidas */
  extraPage: 1200,
  /** Precio por sección adicional sobre las incluidas */
  extraSection: 500,
}

export type AddonId =
  | 'catalog'
  | 'booking'
  | 'store'
  | 'payments'
  | 'admin'
  | 'integrations'
  | 'automations'

export interface AddonRule {
  id: AddonId
  label: string
  description: string
  kind: 'fixed' | 'custom'
  amount: number
  /** Tipos de proyecto que ya incluyen este módulo (no se suma) */
  includedIn?: ProjectTypeId[]
}

export const addons: AddonRule[] = [
  { id: 'catalog', label: 'Catálogo de productos o servicios', description: 'Listado con fotos, precios y filtros', kind: 'fixed', amount: 3000, includedIn: ['ecommerce'] },
  { id: 'booking', label: 'Sistema de reservas o citas', description: 'Calendario de disponibilidad y confirmación', kind: 'fixed', amount: 4500 },
  { id: 'store', label: 'Tienda online (carrito y pedidos)', description: 'Carrito, pedidos y gestión de inventario básica', kind: 'fixed', amount: 9000, includedIn: ['ecommerce'] },
  { id: 'payments', label: 'Pasarela de pagos', description: 'Cobro con tarjeta (requiere cuenta con el proveedor)', kind: 'custom', amount: 0 },
  { id: 'admin', label: 'Panel administrativo', description: 'Gestionar contenido o datos sin programar', kind: 'fixed', amount: 7500, includedIn: ['webapp'] },
  { id: 'integrations', label: 'Integraciones externas', description: 'Google Calendar, CRM, correo, APIs de terceros', kind: 'custom', amount: 0 },
  { id: 'automations', label: 'Automatizaciones', description: 'Flujos con n8n: avisos, registros, seguimiento', kind: 'custom', amount: 0, includedIn: ['automation'] },
]

export type HostingOption = 'need' | 'have' | 'unsure'
export const hostingOptions: { id: HostingOption; label: string }[] = [
  { id: 'need', label: 'Necesito dominio y alojamiento' },
  { id: 'have', label: 'Ya tengo dominio / alojamiento' },
  { id: 'unsure', label: 'No estoy seguro' },
]

/** Margen superior del rango estimado (0.25 = +25 %) */
export const estimateSpread = 0.25
