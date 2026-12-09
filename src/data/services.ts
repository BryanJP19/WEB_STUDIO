import { Building2, Rocket, ShoppingBag, LayoutDashboard, ShieldCheck, Workflow } from 'lucide-react'
import type { ServiceDetail } from '@/types'

/** Servicios con página propia en /servicios/<slug>. */
export const services: ServiceDetail[] = [
  {
    slug: 'paginas-corporativas',
    name: 'Páginas web corporativas',
    shortName: 'Webs corporativas',
    icon: Building2,
    summary: 'Sitios de varias páginas que presentan tu empresa con seriedad y generan confianza.',
    seoTitle: 'Diseño de páginas web corporativas en República Dominicana',
    seoDescription:
      'Páginas web corporativas para empresas, clínicas y profesionales en República Dominicana. Diseño a medida, adaptado a celular, optimizado para Google y conectado a WhatsApp.',
    headline: 'Una web corporativa que trabaja para tu negocio todos los días',
    intro:
      'Tu página es lo primero que revisa un cliente antes de llamarte. Diseñamos sitios claros, rápidos y bien estructurados que explican lo que haces, muestran por qué confiar en ti y facilitan el contacto.',
    benefits: [
      { title: 'Confianza desde el primer vistazo', text: 'Diseño profesional coherente con tu marca, con tus servicios, equipo y ubicación bien presentados.' },
      { title: 'Visible en Google', text: 'Estructura, títulos y datos para que Google entienda tu negocio y lo muestre en búsquedas locales.' },
      { title: 'Contacto sin fricción', text: 'Botones de WhatsApp, llamada y formulario en los puntos donde el cliente decide.' },
    ],
    includes: [
      'Hasta 5 páginas o secciones (Inicio, Servicios, Nosotros, Galería, Contacto)',
      'Diseño responsive para celular, tablet y computadora',
      'Formulario de contacto conectado a WhatsApp',
      'Google Maps, redes sociales y botón flotante de WhatsApp',
      'SEO básico: títulos, descripciones, sitemap y Search Console',
      'Publicación y configuración del dominio',
    ],
    idealFor: ['Clínicas y consultorios', 'Abogados, contadores y consultores', 'Talleres y empresas de construcción', 'Inmobiliarias y agencias de turismo'],
    notIncluded: ['Redacción de todos los textos (te guiamos y los revisamos)', 'Fotografía profesional', 'Tienda online o pagos (ver Tiendas online)'],
    priceNote: 'Paquete Business: RD$8,500. Sitios más amplios o con funciones a medida: Premium.',
    relatedPackageIds: ['business', 'premium'],
    faqs: [
      { q: '¿Puedo ver el diseño antes de publicarlo?', a: 'Sí. Primero preparamos una demo con tu marca y la ajustamos contigo antes de publicar.' },
      { q: '¿Qué necesito para empezar?', a: 'Tu logo (si lo tienes), los servicios que ofreces, fotos de tu negocio y datos de contacto. Si falta algo, te ayudamos a organizarlo.' },
    ],
  },
  {
    slug: 'landing-pages',
    name: 'Landing pages',
    shortName: 'Landing pages',
    icon: Rocket,
    summary: 'Una página enfocada en un objetivo: que el visitante te escriba o reserve.',
    seoTitle: 'Landing pages para negocios y campañas en República Dominicana',
    seoDescription:
      'Diseño de landing pages rápidas y enfocadas en conversión para negocios y campañas en República Dominicana. Contacto directo por WhatsApp. Desde RD$4,500.',
    headline: 'Landing pages que llevan al cliente directo a escribirte',
    intro:
      'Una landing page tiene una sola misión: convertir. Ideal para lanzar un servicio, una promoción o tener presencia profesional rápido, con un mensaje claro y un botón de acción visible en todo momento.',
    benefits: [
      { title: 'Lista en pocos días', text: 'Estructura probada y enfocada: el paquete Starter suele entregarse en 3 a 5 días hábiles.' },
      { title: 'Pensada para el celular', text: 'La mayoría de tus visitas llegan desde redes sociales en el teléfono: diseñamos primero para esa pantalla.' },
      { title: 'Medible', text: 'Contamos los clics a WhatsApp por botón para saber qué funciona.' },
    ],
    includes: [
      'Página única con hasta 4 bloques de contenido',
      'Llamadas a la acción hacia WhatsApp con mensaje preescrito',
      'Diseño adaptado a todos los dispositivos',
      'Ubicación en Google Maps y redes sociales',
      'Publicación en Vercel',
    ],
    idealFor: ['Negocios que solo tienen redes sociales', 'Lanzamiento de un producto o servicio', 'Eventos y marcas personales', 'Campañas de publicidad en redes'],
    notIncluded: ['Páginas internas adicionales', 'Panel para editar contenido', 'Formularios con base de datos'],
    priceNote: 'Paquete Starter: RD$4,500.',
    relatedPackageIds: ['starter', 'business'],
    faqs: [
      { q: '¿Sirve para anuncios de Instagram o Facebook?', a: 'Sí. Una landing es el mejor destino para una campaña porque tiene un único mensaje y un único botón.' },
      { q: '¿Puedo ampliarla después?', a: 'Sí. Puede crecer a un sitio Business con más páginas sin empezar de cero.' },
    ],
  },
  {
    slug: 'tiendas-online',
    name: 'Tiendas online',
    shortName: 'Tiendas online',
    icon: ShoppingBag,
    summary: 'Catálogo de productos con carrito y pedidos, pensado para vender en República Dominicana.',
    seoTitle: 'Tiendas online y catálogos digitales en República Dominicana',
    seoDescription:
      'Desarrollo de tiendas online y catálogos digitales para negocios en República Dominicana: productos, carrito, pedidos por WhatsApp y opción de pagos en línea.',
    headline: 'Vende en línea con una tienda hecha a la medida de tu negocio',
    intro:
      'Desde un catálogo con pedidos por WhatsApp hasta una tienda con carrito y pagos en línea. Definimos contigo el modelo que tiene sentido para tu volumen de ventas y tu forma de entregar.',
    benefits: [
      { title: 'Sin comisiones por venta', text: 'Un catálogo propio con pedidos por WhatsApp no paga comisión a plataformas por cada pedido.' },
      { title: 'Tus productos, bien presentados', text: 'Fotos, variantes, precios en RD$ y búsqueda para que el cliente encuentre rápido.' },
      { title: 'Escalable', text: 'Empieza con catálogo y pedidos; añade pagos en línea e inventario cuando lo necesites.' },
    ],
    includes: [
      'Catálogo con categorías, fotos y precios',
      'Carrito y resumen de pedido enviado por WhatsApp',
      'Panel para administrar productos (según alcance)',
      'Diseño responsive y SEO de productos',
      'Integración de pasarela de pagos (cotización aparte)',
    ],
    idealFor: ['Tiendas de ropa, accesorios y belleza', 'Colmados y distribuidoras', 'Emprendimientos que venden por Instagram', 'Negocios con catálogo de servicios'],
    notIncluded: ['Comisiones y cuenta de la pasarela de pagos', 'Fotografía de productos', 'Logística de envíos'],
    priceNote: 'Desde RD$15,000 (Premium). El precio final depende del número de productos y funciones.',
    relatedPackageIds: ['premium'],
    faqs: [
      { q: '¿Puedo cobrar con tarjeta?', a: 'Sí, integrando una pasarela de pagos. Requiere que abras una cuenta con el proveedor; sus comisiones se pagan aparte.' },
      { q: '¿Quién carga los productos?', a: 'Podemos hacer la carga inicial o enseñarte a hacerlo desde el panel. Se define en la cotización.' },
    ],
  },
  {
    slug: 'sistemas-web',
    name: 'Sistemas web y aplicaciones',
    shortName: 'Sistemas web',
    icon: LayoutDashboard,
    summary: 'Paneles administrativos, reservas, gestión interna y aplicaciones web a medida.',
    seoTitle: 'Desarrollo de sistemas web y aplicaciones a medida en República Dominicana',
    seoDescription:
      'Desarrollo de sistemas web, paneles administrativos, sistemas de reservas y aplicaciones a medida para empresas en República Dominicana, con base de datos segura.',
    headline: 'Sistemas web que ordenan tu operación',
    intro:
      'Cuando una hoja de cálculo o un chat de WhatsApp ya no alcanzan, un sistema web centraliza la información: citas, clientes, pedidos o inventario, con acceso seguro desde cualquier dispositivo.',
    benefits: [
      { title: 'A la medida de tu proceso', text: 'Analizamos cómo trabajas hoy y diseñamos el sistema alrededor de ese flujo, no al revés.' },
      { title: 'Datos seguros', text: 'Autenticación, permisos por usuario y políticas de acceso a nivel de base de datos (PostgreSQL + Supabase).' },
      { title: 'Crecimiento por fases', text: 'Entregas funcionales desde la primera fase para que empieces a usarlo pronto.' },
    ],
    includes: [
      'Análisis del proceso y alcance por escrito',
      'Panel administrativo con inicio de sesión',
      'Base de datos PostgreSQL con respaldo',
      'Roles y permisos',
      'Reportes y exportación según el alcance',
      'Capacitación de uso',
    ],
    idealFor: ['Clínicas que gestionan citas', 'Negocios con agenda o reservas', 'Empresas que gestionan clientes y pedidos', 'Equipos que necesitan un panel interno'],
    notIncluded: ['Licencias de software de terceros', 'Planes de pago de infraestructura cuando el uso supera los niveles gratuitos'],
    priceNote: 'Cotización a medida tras el análisis del alcance.',
    relatedPackageIds: ['premium'],
    faqs: [
      { q: '¿Tienen ejemplos?', a: 'Sí: el panel de ofertas de JP Art Design y la agenda de citas de la clínica Dra. Mely Santos están en el portafolio.' },
      { q: '¿Cuánto cuesta mantener el sistema?', a: 'Muchos sistemas pequeños funcionan dentro de los niveles gratuitos de Supabase y Vercel. Si el uso crece, te informamos antes de cualquier coste.' },
    ],
  },
  {
    slug: 'mantenimiento-web',
    name: 'Mantenimiento web',
    shortName: 'Mantenimiento',
    icon: ShieldCheck,
    summary: 'Respaldos, seguridad y cambios de contenido por una cuota mensual fija.',
    seoTitle: 'Mantenimiento de páginas web en República Dominicana',
    seoDescription:
      'Planes de mantenimiento web mensuales en República Dominicana: respaldos, seguridad, actualizaciones y cambios de contenido. Desde RD$500 al mes.',
    headline: 'Tu página al día, segura y sin preocupaciones',
    intro:
      'Una web sin mantenimiento se queda desactualizada: precios viejos, fotos de hace años y dependencias sin parches. Con una cuota fija nos encargamos de que siga funcionando y represente bien a tu negocio.',
    benefits: [
      { title: 'Cuota fija y clara', text: 'Sabes cuánto pagas cada mes y qué incluye. Puedes cancelar cuando quieras.' },
      { title: 'Respaldos y seguridad', text: 'Copias de seguridad y revisión de dependencias para prevenir problemas.' },
      { title: 'Cambios rápidos', text: 'Pides el cambio por WhatsApp y lo aplicamos dentro del plan.' },
    ],
    includes: ['Respaldos periódicos', 'Revisión de seguridad', 'Cambios de contenido según el plan', 'Reporte de visitas (planes Business y Premium)'],
    idealFor: ['Negocios que cambian precios o promociones con frecuencia', 'Sitios con formularios, reservas o catálogo', 'Quien no quiere ocuparse de la parte técnica'],
    notIncluded: ['Nuevas funcionalidades o páginas (se cotizan aparte)', 'Renovación de dominio o servicios externos'],
    priceNote: 'Desde RD$500 al mes.',
    relatedPackageIds: [],
    faqs: [
      { q: '¿Puedo contratar mantenimiento para una web que no hicieron ustedes?', a: 'Sí, después de una revisión técnica para conocer cómo está construida.' },
      { q: '¿Hay permanencia mínima?', a: 'No. Puedes cancelar cuando quieras avisando antes de la siguiente renovación.' },
    ],
  },
  {
    slug: 'automatizacion',
    name: 'Automatización de procesos',
    shortName: 'Automatización',
    icon: Workflow,
    summary: 'Conectamos tus herramientas para eliminar tareas manuales repetitivas.',
    seoTitle: 'Automatización de procesos para negocios en República Dominicana',
    seoDescription:
      'Automatización de procesos empresariales con n8n, formularios, correo, Google Calendar y bases de datos. Menos tareas manuales para negocios en República Dominicana.',
    headline: 'Deja que los procesos repetitivos se hagan solos',
    intro:
      'Registrar cada solicitud en una hoja, avisar al equipo, enviar recordatorios, copiar datos entre sistemas... Diseñamos flujos automáticos con herramientas como n8n para que tu equipo se dedique a atender clientes.',
    benefits: [
      { title: 'Menos errores', text: 'Los datos pasan de un sistema a otro sin copiar y pegar.' },
      { title: 'Respuesta más rápida', text: 'Avisos inmediatos cuando entra una solicitud, cita o pedido.' },
      { title: 'Herramientas económicas', text: 'Priorizamos opciones gratuitas o de bajo costo, como n8n autoalojado.' },
    ],
    includes: [
      'Mapeo del proceso actual',
      'Diseño del flujo automatizado',
      'Conexión con formularios, correo, Google Calendar, hojas de cálculo o base de datos',
      'Documentación del flujo',
    ],
    idealFor: ['Negocios que reciben muchas solicitudes por formulario', 'Equipos que agendan citas manualmente', 'Empresas que copian datos entre herramientas'],
    notIncluded: ['Licencias o planes de pago de las herramientas conectadas', 'APIs oficiales que requieran aprobación del proveedor (p. ej. WhatsApp Business API)'],
    priceNote: 'Cotización a medida según el proceso.',
    relatedPackageIds: [],
    faqs: [
      { q: '¿Qué es n8n?', a: 'Una herramienta de automatización de código abierto que conecta aplicaciones mediante flujos visuales. Puede alojarse a bajo costo.' },
      { q: '¿Pueden automatizar WhatsApp?', a: 'Los enlaces y mensajes preescritos sí. Los envíos automáticos requieren la API oficial de WhatsApp Business, con aprobación y costes de Meta.' },
    ],
  },
]

export const getService = (slug: string) => services.find((s) => s.slug === slug)
