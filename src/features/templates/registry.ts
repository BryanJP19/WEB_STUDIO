import { lazy, type ComponentType } from 'react'

export interface TemplateMeta {
  id: 'corporate' | 'dental' | 'restaurant' | 'barber' | 'ecommerce'
  name: string
  sector: string
  description: string
  highlights: string[]
  /** Colores de muestra para la tarjeta de la galería */
  palette: [string, string, string]
}

/** Registro de plantillas comerciales. Cada demo usa contenido ficticio claramente marcado. */
export const templates: TemplateMeta[] = [
  { id: 'corporate', name: 'CorporateTemplate', sector: 'Empresas y servicios profesionales', description: 'Sobria y orientada a la confianza: áreas de práctica, equipo, casos y formulario de consulta.', highlights: ['Áreas de servicio', 'Perfil del equipo', 'Formulario de consulta'], palette: ['#0f1b2d', '#c9a45c', '#f5f3ee'] },
  { id: 'dental', name: 'DentalTemplate', sector: 'Clínicas dentales y centros médicos', description: 'Clara y tranquilizadora: tratamientos, horarios, seguros aceptados y solicitud de cita.', highlights: ['Solicitud de cita', 'Tratamientos', 'Horarios y ubicación'], palette: ['#e8f4f6', '#0e7c86', '#ffffff'] },
  { id: 'restaurant', name: 'RestaurantTemplate', sector: 'Restaurantes y cafeterías', description: 'Cálida y apetitosa: menú por categorías, pedidos por WhatsApp y reservas de mesa.', highlights: ['Menú por categorías', 'Pedido por WhatsApp', 'Reserva de mesa'], palette: ['#1c1410', '#d9822b', '#f6ead8'] },
  { id: 'barber', name: 'BarberTemplate', sector: 'Barberías y salones', description: 'Urbana y de alto contraste: servicios con precios, galería de cortes, equipo y reserva de turno.', highlights: ['Lista de precios', 'Galería de cortes', 'Reserva de turno'], palette: ['#0b0b0b', '#e3ff3a', '#f2f2f2'] },
  { id: 'ecommerce', name: 'EcommerceTemplate', sector: 'Tiendas online', description: 'Limpia y comercial: catálogo filtrable, carrito y pedido enviado por WhatsApp.', highlights: ['Catálogo con filtros', 'Carrito', 'Pedido por WhatsApp'], palette: ['#ffffff', '#111111', '#ff5a36'] },
]

export const templateComponents: Record<TemplateMeta['id'], ComponentType> = {
  corporate: lazy(() => import('./corporate/CorporateTemplate')),
  dental: lazy(() => import('./dental/DentalTemplate')),
  restaurant: lazy(() => import('./restaurant/RestaurantTemplate')),
  barber: lazy(() => import('./barber/BarberTemplate')),
  ecommerce: lazy(() => import('./ecommerce/EcommerceTemplate')),
}
