import type { Project } from '@/types'

/**
 * Proyectos REALES publicados. Solo información comprobada en el código fuente de cada
 * repositorio (README, package.json y estructura). No añadir cifras ni resultados sin evidencia.
 * Capturas: /public/<nombre>.webp (1200 px) y /public/<nombre>-640.webp (640 px).
 */
export const projects: Project[] = [
  {
    slug: 'desamparados-tours',
    name: 'Desamparados Tours RD',
    type: 'Sitio web con reservas y panel del staff',
    sector: 'Excursiones y turismo local',
    summary:
      'Sitio multipágina para una agencia de excursiones de un día por República Dominicana con salida desde Santo Domingo, con reservas en línea y un panel donde el equipo publica los viajes de cada mes.',
    description: [
      'Desamparados Tours RD organiza viajes de domingo a destinos como Barahona, Samaná, Isla Saona, Punta Cana y Constanza, y necesitaba publicar el calendario de salidas y recibir reservas sin depender de un programador cada mes.',
      'Se desarrolló un sitio con Next.js con los próximos viajes, una página por destino, formularios de reserva y contacto que guardan cada solicitud y abren WhatsApp, y un panel privado para el staff donde se crean y editan los viajes con sus fotos, se gestionan las solicitudes y se ajustan anticipo, tasas de cambio y datos de contacto.',
    ],
    features: [
      'Calendario de viajes con página por destino, precio por persona y anticipo',
      'Formularios de reserva y contacto guardados en base de datos, con enlace directo a WhatsApp',
      'Idioma español e inglés, y precios en pesos, dólares o euros',
      'Panel del staff: crear, editar, duplicar, ocultar o marcar agotado cada viaje, y copiar un mes al siguiente',
      'Gestión de solicitudes por estado (nueva, contactada, confirmada, cancelada) y cuentas del equipo con roles',
      'SEO técnico: metadatos, sitemap y datos estructurados de agencia de viajes y excursiones',
    ],
    stack: ['Next.js', 'React', 'TypeScript', 'Neon (Postgres)', 'Vercel Blob', 'Vercel'],
    url: 'https://desamparadostour.vercel.app/',
    image: '/desamparados-tours.webp',
    imageWidth: 1200,
    imageHeight: 570,
    serviceSlug: 'sistemas-web',
  },
  {
    slug: 'jp-art-design',
    name: 'JP Art Design',
    type: 'Sitio web con panel administrativo',
    sector: 'Diseño gráfico, sublimación y DTF',
    summary:
      'Sitio para un estudio de diseño gráfico, sublimación y DTF en Santo Domingo, con ofertas y datos de contacto que el propio negocio administra desde un panel privado.',
    description: [
      'JP Art Design necesitaba mostrar sus servicios y publicar ofertas sin depender de un programador cada vez que cambia un precio o una promoción.',
      'Se desarrolló un sitio con estética oscura y acentos neón, acorde a una marca creativa, y un panel de administrador en /admin protegido con usuario y contraseña. Las ofertas, los servicios y los datos de contacto se guardan en Supabase.',
    ],
    features: [
      'Panel de administrador privado con inicio de sesión',
      'Crear, editar, ocultar, ordenar y borrar ofertas, con foto',
      'Precio y fecha de vencimiento por oferta',
      'Edición de servicios, teléfono, WhatsApp, correo, Instagram, horario y aviso de pago',
      'Base de datos y autenticación con Supabase',
    ],
    stack: ['React', 'Vite', 'JavaScript', 'Supabase', 'Vercel'],
    url: 'https://jp-art-desing.vercel.app/',
    repo: 'https://github.com/BryanJP19/JP_ART_DESING',
    image: '/jp-art.webp',
    imageWidth: 1200,
    imageHeight: 570,
    serviceSlug: 'sistemas-web',
  },
  {
    slug: 'dj-casper',
    name: 'DJ Casper',
    type: 'Landing page de cotizaciones',
    sector: 'DJ para bodas, fiestas y eventos',
    summary:
      'Landing page para un DJ que trabaja en Estados Unidos y República Dominicana, pensada para convertir visitas en solicitudes de cotización por WhatsApp.',
    description: [
      'El objetivo de DJ Casper era recibir solicitudes de cotización personalizadas, sin publicar precios fijos.',
      'Se construyó una landing con TypeScript y CSS propio, con servicios, proceso, galería, preguntas frecuentes y enlaces de WhatsApp generados con el mensaje ya escrito. El contenido está centralizado para que añadir otro idioma no requiera tocar los componentes.',
    ],
    features: [
      'Solicitud de cotización directa por WhatsApp',
      'Secciones de servicios, proceso, galería, preguntas frecuentes y redes',
      'Contenido centralizado y preparado para otros idiomas',
      'Pruebas automatizadas con Vitest y Testing Library',
    ],
    stack: ['React', 'Vite', 'TypeScript', 'CSS', 'Lucide', 'Vitest', 'Vercel'],
    url: 'https://djcasper.vercel.app/',
    repo: 'https://github.com/BryanJP19/DJ_Casper',
    image: '/dj-casper.webp',
    imageWidth: 1200,
    imageHeight: 570,
    serviceSlug: 'landing-pages',
  },
  {
    slug: 'clinica-dental-mely-santos',
    name: 'Dra. Mely Santos',
    type: 'Sitio web con agenda de citas',
    sector: 'Clínica odontológica en Santo Domingo',
    summary:
      'Sitio para una clínica odontológica en Santo Domingo con catálogo de servicios, calendario para solicitar citas y un panel privado para el personal.',
    description: [
      'La clínica necesitaba presentar sus tratamientos con claridad y organizar las solicitudes de cita que antes llegaban dispersas.',
      'Se desarrolló un sitio con los servicios odontológicos, horarios y contacto, un calendario que ofrece horarios disponibles según el día, y un panel con inicio de sesión donde el personal gestiona las citas (pendiente, confirmada, completada) y los mensajes.',
    ],
    features: [
      'Catálogo de 9 servicios odontológicos',
      'Calendario de citas con horarios según el día de la semana',
      'Panel del personal con inicio de sesión',
      'Estados de cita: pendiente, confirmada y completada',
      'Mensajes de contacto guardados en base de datos',
      'Contacto directo por WhatsApp y ubicación',
    ],
    stack: ['React', 'Vite', 'JavaScript', 'Supabase', 'Vercel'],
    url: 'https://clinicadentalmelysantos.vercel.app/',
    repo: 'https://github.com/BryanJP19/Clinica_Dental_Mely_Santos',
    image: '/clinica-mely.webp',
    imageWidth: 1200,
    imageHeight: 570,
    serviceSlug: 'paginas-corporativas',
  },
]

export const getProject = (slug: string) => projects.find((p) => p.slug === slug)
