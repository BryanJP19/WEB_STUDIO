import {
  Scissors, UtensilsCrossed, Stethoscope, Briefcase, Wrench, Building, Palmtree, ShoppingCart,
  Gauge, MessageCircle, Search, Code2, Smartphone, HandCoins,
} from 'lucide-react'
import type { FAQItem, NavItem, Sector, Testimonial } from '@/types'

export const navigation: NavItem[] = [
  {
    label: 'Servicios',
    to: '/servicios',
    children: [
      { label: 'Páginas corporativas', to: '/servicios/paginas-corporativas', description: 'Sitios de varias páginas para empresas' },
      { label: 'Landing pages', to: '/servicios/landing-pages', description: 'Una página enfocada en convertir' },
      { label: 'Tiendas online', to: '/servicios/tiendas-online', description: 'Catálogo, carrito y pedidos' },
      { label: 'Sistemas web', to: '/servicios/sistemas-web', description: 'Paneles, reservas y gestión' },
      { label: 'Automatización', to: '/servicios/automatizacion', description: 'Procesos que se hacen solos' },
      { label: 'Mantenimiento', to: '/servicios/mantenimiento-web', description: 'Tu web segura y al día' },
    ],
  },
  { label: 'Portafolio', to: '/portafolio' },
  { label: 'Plantillas', to: '/plantillas' },
  { label: 'Precios', to: '/#precios' },
  { label: 'Nosotros', to: '/nosotros' },
  { label: 'Contacto', to: '/contacto' },
]

/** Sectores atendidos. `templateId` enlaza con una plantilla en /plantillas. */
export const sectors: Sector[] = [
  { id: 'salud', name: 'Clínicas y consultorios', icon: Stethoscope, text: 'Servicios, equipo y citas en línea. Transmite confianza desde el primer vistazo.', needs: ['Agenda de citas', 'Servicios y especialidades', 'Ubicación y horarios'], serviceSlug: 'paginas-corporativas', templateId: 'dental' },
  { id: 'restaurantes', name: 'Restaurantes y cafeterías', icon: UtensilsCrossed, text: 'Menú digital, ubicación y pedidos directos por WhatsApp sin pagar comisiones.', needs: ['Menú con precios', 'Pedidos por WhatsApp', 'Reservas de mesa'], serviceSlug: 'paginas-corporativas', templateId: 'restaurant' },
  { id: 'barberias', name: 'Barberías y salones', icon: Scissors, text: 'Muestra tus cortes, precios y horarios. Tus clientes reservan en un toque.', needs: ['Galería de trabajos', 'Lista de precios', 'Reserva de turno'], serviceSlug: 'landing-pages', templateId: 'barber' },
  { id: 'profesionales', name: 'Servicios profesionales', icon: Briefcase, text: 'Abogados, contadores y consultores: una carta de presentación seria y clara.', needs: ['Áreas de práctica', 'Perfil profesional', 'Contacto directo'], serviceSlug: 'paginas-corporativas', templateId: 'corporate' },
  { id: 'inmobiliarias', name: 'Inmobiliarias', icon: Building, text: 'Propiedades con fotos, características, precio y contacto con el agente.', needs: ['Listado de propiedades', 'Filtros por zona y precio', 'Contacto por propiedad'], serviceSlug: 'sistemas-web' },
  { id: 'turismo', name: 'Turismo y excursiones', icon: Palmtree, text: 'Excursiones con fotos, itinerario, precios y reservas directas.', needs: ['Catálogo de excursiones', 'Reservas', 'Contenido en inglés'], serviceSlug: 'paginas-corporativas' },
  { id: 'comercios', name: 'Tiendas y comercios', icon: ShoppingCart, text: 'Catálogo de productos con pedidos por WhatsApp o pagos en línea.', needs: ['Catálogo', 'Carrito', 'Pagos o pedidos'], serviceSlug: 'tiendas-online', templateId: 'ecommerce' },
  { id: 'talleres', name: 'Talleres y construcción', icon: Wrench, text: 'Portafolio de trabajos realizados y solicitud de cotización.', needs: ['Galería de trabajos', 'Servicios', 'Cotización'], serviceSlug: 'paginas-corporativas', templateId: 'corporate' },
]

export const processSteps = [
  { title: 'Diagnóstico', text: 'Conversamos sobre tu negocio, tus clientes y el objetivo de la web. Definimos el alcance por escrito.' },
  { title: 'Propuesta y anticipo', text: 'Recibes la cotización con el desglose. Al confirmar, se agenda el proyecto.' },
  { title: 'Diseño y demo', text: 'Preparamos una demo con tu marca para que veas la dirección antes de desarrollar todo.' },
  { title: 'Desarrollo', text: 'Construimos las páginas y funciones con tus textos, fotos y servicios.' },
  { title: 'Revisión y pruebas', text: 'Revisas en tu celular y computadora; probamos formularios, enlaces y velocidad.' },
  { title: 'Lanzamiento y soporte', text: 'Publicamos, conectamos tu dominio y te explicamos cómo pedir cambios.' },
]

export const technologies = [
  { name: 'React', text: 'Interfaces rápidas y mantenibles' },
  { name: 'TypeScript', text: 'Código con tipos, menos errores' },
  { name: 'Vite', text: 'Compilación moderna y ligera' },
  { name: 'Supabase', text: 'Autenticación y base de datos' },
  { name: 'PostgreSQL', text: 'Base de datos robusta y segura' },
  { name: 'Vercel', text: 'Publicación global con HTTPS' },
  { name: 'n8n', text: 'Automatización de procesos' },
  { name: 'GitHub', text: 'Control de versiones del código' },
]

export const differentiators = [
  { icon: MessageCircle, title: 'Conectado a WhatsApp', text: 'Cada página lleva al cliente a escribirte con un mensaje ya preparado.' },
  { icon: Gauge, title: 'Rápido de verdad', text: 'HTML prerenderizado, imágenes optimizadas y código ligero para cargar rápido en datos móviles.' },
  { icon: Search, title: 'Preparado para Google', text: 'Títulos, descripciones, sitemap y datos estructurados en cada página.' },
  { icon: Smartphone, title: 'Diseñado para el celular', text: 'Pensamos primero en la pantalla donde está la mayoría de tus clientes.' },
  { icon: Code2, title: 'Código propio, sin plantillas pesadas', text: 'Desarrollo a medida con tecnologías modernas; el código queda documentado.' },
  { icon: HandCoins, title: 'Precios claros en RD$', text: 'Paquetes publicados y cotizaciones con desglose. Sin sorpresas.' },
]

export const faqs: FAQItem[] = [
  { q: '¿Cuánto tiempo tarda la entrega de la página?', a: 'El paquete Starter suele estar listo en 3 a 5 días hábiles y el Business en 1 a 2 semanas. Los proyectos Premium y sistemas web se planifican según el alcance.' },
  { q: '¿Tengo que pagar alojamiento (hosting) o dominio?', a: 'El dominio (tunegocio.com o .com.do) se paga al registrador cada año. Muchos sitios pueden publicarse en el plan gratuito de Vercel; si tu proyecto necesita un plan de pago te lo indicamos antes. Todo queda a tu nombre.' },
  { q: '¿Cómo es la forma de pago?', a: 'Se trabaja con un anticipo al confirmar el proyecto y el saldo a la entrega. Los porcentajes se indican en la cotización.' },
  { q: '¿Cómo funciona el mantenimiento mensual?', a: 'Pagas una cuota fija y nos encargamos de respaldos, seguridad y cambios de contenido según el plan. Puedes cancelarlo cuando quieras.' },
  { q: '¿Puedo actualizar la información de mi página después?', a: 'Sí. Puedes pedir los cambios por WhatsApp, contratar un plan de mantenimiento o, en proyectos Premium, editar desde un panel administrativo.' },
  { q: '¿Atienden negocios de todo el país o del extranjero?', a: 'Sí. Trabajamos en remoto con negocios de toda República Dominicana y podemos atender clientes internacionales.' },
]

/**
 * Testimonios REALES. Déjalo vacío hasta tener permiso del cliente para publicar su opinión:
 * la sección se oculta automáticamente cuando no hay testimonios.
 */
export const testimonials: Testimonial[] = []
