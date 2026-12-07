// Calendario de Instagram: diciembre 2026 (semana del 8 al 13 + resto del mes).
// Cada post tiene fecha, hora sugerida, formato, slides (para las imágenes) y caption.
// Tipos de slide: cover, list, price, shot, cta, big, steps.

const WA = '809-405-0662'
const SITE = 'web-studio-pied-six.vercel.app'
const TAGS_BASE = '#paginasweb #diseñoweb #republicadominicana #santodomingo #emprendedoresrd #negociosrd'

const cta = (title = '¿Hablamos de tu página?') => ({
  k: 'cta',
  title,
  text: `Escríbeme por WhatsApp y te preparo una demo de cómo se vería tu negocio.`,
})

export const posts = [
  // ───────────── SEMANA 1 ─────────────
  {
    id: '01', date: '2026-12-08', day: 'Mar 8', time: '7:00 p. m.', format: 'Carrusel', week: 1,
    goal: 'Presentarte como diseñador web (tu cuenta hasta ahora es personal)',
    slides: [
      { k: 'cover', kicker: 'Nuevo capítulo', title: 'Ahora hago páginas web para negocios en RD', sub: 'Soy Bryan Jiménez. Desliza y te cuento →' },
      { k: 'list', title: 'Lo que hago', items: ['Páginas web rápidas y adaptadas al celular', 'Botón directo a tu WhatsApp', 'Tu negocio visible en Google Maps', 'Diseño a la medida de tu marca'] },
      { k: 'list', title: 'Para quién', items: ['Barberías y salones', 'Restaurantes y cafeterías', 'Consultorios y dentistas', 'Talleres, inmobiliarias y turismo'] },
      cta('Si tienes un negocio, esto es para ti'),
    ],
    caption: `Nuevo capítulo 🚀

Muchos me conocen por las fotos de Constanza y la playa 😅, pero hoy les cuento a qué me dedico: hago páginas web para negocios en República Dominicana.

✅ Rápidas y adaptadas al celular
✅ Con botón directo a tu WhatsApp
✅ Visibles en Google Maps

Si tienes un negocio (o conoces a alguien que lo tenga), escríbeme y te muestro una demo de cómo se vería. 👇

📲 WhatsApp: ${WA}
🌐 ${SITE}

${TAGS_BASE} #emprendimiento`,
  },
  {
    id: '02', date: '2026-12-09', day: 'Mié 9', time: '12:30 p. m.', format: 'Imagen', week: 1,
    goal: 'Problema → solución (Google Maps + WhatsApp)',
    slides: [
      { k: 'big', kicker: 'Pregunta seria', title: 'Si alguien busca tu negocio en Google hoy… ¿te encuentra?', sub: 'Una página web + Google Maps + WhatsApp = clientes que llegan solos.' },
    ],
    caption: `Haz la prueba ahora mismo 🔎

Busca en Google el tipo de negocio que tienes + tu sector. ¿Aparece el tuyo? ¿O aparece la competencia?

Una página web sencilla, conectada a Google Maps y con botón de WhatsApp, hace que el cliente que te busca te encuentre… y te escriba en un toque.

Cuéntame en los comentarios qué te salió 👇

📲 ${WA}

${TAGS_BASE} #googlemaps #marketingdigital`,
  },
  {
    id: '03', date: '2026-12-10', day: 'Jue 10', time: '7:00 p. m.', format: 'Carrusel', week: 1,
    goal: 'Portafolio: prueba real de trabajo',
    slides: [
      { k: 'cover', kicker: 'Proyecto real', title: 'Clínica Dental Dra. Mely Santos', sub: 'Sitio web para clínica odontológica en Santo Domingo' },
      { k: 'shot', img: 'clinica-mely.webp', title: 'Moderno, limpio y profesional', text: 'Servicios, equipo y citas por WhatsApp.' },
      { k: 'list', title: 'Qué incluye', items: ['Información clara de servicios', 'Presentación del equipo', 'Contacto directo por WhatsApp', 'Optimizado para Google y Maps'] },
      cta('¿Tienes un consultorio?'),
    ],
    caption: `Proyecto real: Clínica Dental Dra. Mely Santos 🦷

Un consultorio necesita transmitir confianza desde el primer vistazo. Por eso esta web tiene:

🔹 Servicios explicados de forma clara
🔹 Presentación del equipo
🔹 Citas directas por WhatsApp
🔹 Optimización para Google y Google Maps

Mírala en vivo 👉 clinicadentalmelysantos.vercel.app

¿Tienes un consultorio o conoces a un doctor que necesite su página? Escríbeme 📲 ${WA}

${TAGS_BASE} #odontologia #dentistasrd #consultoriomedico`,
  },
  {
    id: '04', date: '2026-12-11', day: 'Vie 11', time: '6:00 p. m.', format: 'Reel', week: 1,
    goal: 'Alcance: contenido rápido y compartible',
    slides: [
      { k: 'big', kicker: 'Reel', title: '3 señales de que tu negocio necesita una página web', sub: 'La #2 le pasa a casi todos 👀' },
    ],
    reel: [
      '0–2 s · Tú a cámara: "3 señales de que tu negocio necesita una página web" (texto en pantalla).',
      '2–6 s · Señal 1: "Te preguntan los precios por DM todo el día". Muestra tu celular lleno de mensajes.',
      '6–10 s · Señal 2: "Te buscan en Google y aparece la competencia". Graba la pantalla de una búsqueda.',
      '10–14 s · Señal 3: "Tu único catálogo son fotos sueltas en Instagram".',
      '14–18 s · Muestra en el celular una de tus webs (Clínica Mely o DJ Casper) haciendo scroll.',
      '18–20 s · Cierre: "Escríbeme y te hago una demo". Texto: WhatsApp ' + WA,
      'Audio: un sonido en tendencia de Reels, volumen bajo debajo de tu voz.',
    ],
    caption: `¿Cuántas de estas te pasan? 👀

1️⃣ Te preguntan los precios por DM todo el día
2️⃣ Te buscan en Google y aparece la competencia
3️⃣ Tu único catálogo son fotos sueltas en Instagram

Si marcaste al menos una, una página web te ahorra tiempo y te trae clientes.

Guárdalo 📌 y compártelo con alguien que tenga negocio.

📲 ${WA}

${TAGS_BASE} #reelsrd #tipsdenegocio`,
  },
  {
    id: '05', date: '2026-12-12', day: 'Sáb 12', time: '11:00 a. m.', format: 'Carrusel', week: 1,
    goal: 'Mostrar precios claros (filtra curiosos y atrae clientes listos)',
    slides: [
      { k: 'cover', kicker: 'Precios claros', title: '¿Cuánto cuesta una página web en RD?', sub: 'Tres paquetes, sin letras pequeñas →' },
      { k: 'price', name: 'Básico', price: 'RD$4,500', items: ['Página de una sección', 'Botón directo a WhatsApp', 'Diseño adaptado a móvil', 'Ubicación en Google Maps'] },
      { k: 'price', name: 'Profesional', badge: 'El más pedido', price: 'RD$8,500', items: ['Hasta 5 secciones', 'Galería de fotos y servicios', 'Formulario que envía a WhatsApp', 'Optimización para Google'] },
      { k: 'price', name: 'Premium', price: 'RD$15,000 – 25,000', items: ['Sitio multipágina a medida', 'Reservas o catálogo', 'Panel para editar contenido', 'Soporte prioritario'] },
      cta('¿Cuál va con tu negocio?'),
    ],
    caption: `¿Cuánto cuesta una página web en RD? 💸 Aquí van mis precios, claros:

🟦 Básico — RD$4,500
Una sección, WhatsApp, móvil y Google Maps.

🟦 Profesional — RD$8,500 (el más pedido)
Hasta 5 secciones, galería, formulario a WhatsApp y optimización para Google.

🟦 Premium — RD$15,000 a 25,000
Multipágina, reservas o catálogo y panel para editar tú mismo.

El hosting y el dominio quedan a tu nombre y te asesoro para elegirlos.

¿Cuál va con tu negocio? Comenta "INFO" y te escribo 👇

📲 ${WA}

${TAGS_BASE} #preciospaginaweb`,
  },
  {
    id: '06', date: '2026-12-13', day: 'Dom 13', time: '5:00 p. m.', format: 'Imagen', week: 1,
    goal: 'Interacción (comentarios) y cierre de semana',
    slides: [
      { k: 'big', kicker: 'Domingo de planes', title: '¿Cuál es la meta de tu negocio para 2027?', sub: 'Te leo en los comentarios 👇' },
    ],
    caption: `Domingo de planes ☕

Se acaba el año y es buen momento para pensar en grande. ¿Cuál es LA meta de tu negocio para 2027?

💬 Más clientes
💬 Vender por internet
💬 Abrir otro local
💬 Otra (cuéntame)

Te leo en los comentarios y le doy una idea a cada uno 👇

${TAGS_BASE} #metas2027`,
  },

  // ───────────── SEMANA 2 ─────────────
  {
    id: '07', date: '2026-12-14', day: 'Lun 14', time: '7:00 p. m.', format: 'Carrusel', week: 2,
    goal: 'Sector: barberías y salones',
    slides: [
      { k: 'cover', kicker: 'Barberías y salones', title: 'Tu agenda llena, sin contestar 100 DMs', sub: 'Lo que debe tener la web de tu barbería →' },
      { k: 'list', title: 'Lo que debe tener', items: ['Fotos de tus mejores cortes', 'Precios y horarios a la vista', 'Reserva por WhatsApp en un toque', 'Ubicación en Google Maps'] },
      { k: 'big', kicker: 'Diciembre', title: 'En diciembre todo el mundo quiere su corte. ¿Te encuentran a ti?', sub: '' },
      cta('Barbero/a, esto es para ti'),
    ],
    caption: `Barberos y estilistas 💈✂️

Diciembre es temporada alta y el teléfono no para. Una página web te organiza:

✅ Tus mejores cortes en una galería
✅ Precios y horarios a la vista (menos "¿cuánto cuesta?")
✅ Reserva por WhatsApp en un toque
✅ Ubicación en Google Maps

Etiqueta a tu barbero 👇 y si eres tú, escríbeme: ${WA}

${TAGS_BASE} #barberiard #barberosrd #salondebelleza`,
  },
  {
    id: '08', date: '2026-12-16', day: 'Mié 16', time: '12:30 p. m.', format: 'Carrusel', week: 2,
    goal: 'Portafolio: DJ / eventos',
    slides: [
      { k: 'cover', kicker: 'Proyecto real', title: 'DJ Casper', sub: 'Web para DJ de bodas, fiestas y eventos' },
      { k: 'shot', img: 'dj-casper.webp', title: 'Para eventos en EE. UU. y RD', text: 'Cotización directa por WhatsApp y enlaces a sus redes.' },
      cta('¿Trabajas en eventos?'),
    ],
    caption: `Proyecto real: DJ Casper 🎧

Una web para DJ de bodas, fiestas y eventos en Estados Unidos y República Dominicana:

🔹 Presentación profesional
🔹 Cotización directa por WhatsApp
🔹 Enlaces a todas sus redes

En temporada de fiestas, quien tiene su web lista cierra más eventos.

Mírala 👉 djcasper.vercel.app

¿DJ, fotógrafo, decorador o planner? Escríbeme 📲 ${WA}

${TAGS_BASE} #djrd #eventosrd #bodasrd`,
  },
  {
    id: '09', date: '2026-12-18', day: 'Vie 18', time: '6:00 p. m.', format: 'Reel', week: 2,
    goal: 'Mostrar el proceso (quita el miedo a empezar)',
    slides: [
      { k: 'steps', title: 'Así hacemos tu página en 4 pasos', items: ['Contacto y diagnóstico', 'Estructura y demo', 'Contenido e integración', 'Lanzamiento'] },
    ],
    reel: [
      '0–2 s · Texto: "¿Cómo se hace una página web?" + tú frente a la laptop.',
      '2–5 s · Paso 1 "Contacto y diagnóstico": captura de un chat de WhatsApp (sin datos reales del cliente).',
      '5–9 s · Paso 2 "Estructura y demo": graba la pantalla con el diseño en proceso.',
      '9–13 s · Paso 3 "Contenido e integración": se agregan fotos y el botón de WhatsApp.',
      '13–17 s · Paso 4 "Lanzamiento": la web abierta en el celular + Google Maps.',
      '17–20 s · Cierre: "Básico listo en 3 a 5 días". Texto: WhatsApp ' + WA,
    ],
    caption: `Así nace la página web de tu negocio 👇

1️⃣ Contacto y diagnóstico — entiendo lo que necesitas
2️⃣ Estructura y demo — una plantilla adaptada a tu marca
3️⃣ Contenido e integración — tus fotos, servicios y WhatsApp
4️⃣ Lanzamiento — activa en internet y en Google Maps

⏱️ El Básico suele estar listo en 3 a 5 días y el Profesional en 1 a 2 semanas.

¿Empezamos? 📲 ${WA}

${TAGS_BASE} #procesocreativo #desarrolloweb`,
  },
  {
    id: '10', date: '2026-12-19', day: 'Sáb 19', time: '11:00 a. m.', format: 'Carrusel', week: 2,
    goal: 'Sector: restaurantes y cafeterías',
    slides: [
      { k: 'cover', kicker: 'Restaurantes y cafeterías', title: 'Recibe pedidos sin pagar comisiones', sub: 'Tu menú digital con pedidos por WhatsApp →' },
      { k: 'list', title: 'Tu web de restaurante', items: ['Menú digital con fotos y precios', 'Pedidos directos por WhatsApp', 'Horario y ubicación en Maps', 'Fácil de compartir por link o QR'] },
      { k: 'big', kicker: 'La idea', title: 'Las apps de delivery cobran comisión. Tu WhatsApp no.', sub: '' },
      cta('¿Tienes un restaurante?'),
    ],
    caption: `Restaurantes y cafeterías 🍽️☕

Las apps de delivery te ayudan, pero cobran comisión en cada pedido. Con tu propia web:

✅ Menú digital con fotos y precios
✅ Pedidos directos a tu WhatsApp
✅ Horario y ubicación en Google Maps
✅ Un link o QR para poner en la mesa y en tu bio

Etiqueta a tu restaurante favorito 👇

📲 ${WA}

${TAGS_BASE} #restaurantesrd #comidard #menudigital`,
  },

  // ───────────── SEMANA 3 ─────────────
  {
    id: '11', date: '2026-12-21', day: 'Lun 21', time: '7:00 p. m.', format: 'Carrusel', week: 3,
    goal: 'Resolver dudas frecuentes (objeciones)',
    slides: [
      { k: 'cover', kicker: 'Preguntas frecuentes', title: 'Lo que todos me preguntan antes de hacer su web', sub: 'Desliza →' },
      { k: 'big', kicker: '¿Cuánto tarda?', title: 'Básico: 3 a 5 días. Profesional: 1 a 2 semanas.', sub: 'El Premium se acuerda según el alcance.' },
      { k: 'big', kicker: '¿Hosting y dominio?', title: 'Quedan a tu nombre. Yo te asesoro para elegirlos.', sub: 'Se pagan directamente al proveedor.' },
      { k: 'big', kicker: '¿Y si quiero cambiar algo?', title: 'Me escribes por WhatsApp o eliges un plan de mantenimiento.', sub: 'El Premium incluye un panel para editar tú mismo.' },
      cta('¿Otra pregunta? Escríbeme'),
    ],
    caption: `Las 3 preguntas que más me hacen 🤔

⏱️ ¿Cuánto tarda?
Básico: 3 a 5 días. Profesional: 1 a 2 semanas. Premium: según el alcance.

🌐 ¿Hosting y dominio?
Quedan a TU nombre. Te asesoro para elegirlos y se pagan al proveedor.

✏️ ¿Y si quiero cambiar algo después?
Me lo pides por WhatsApp o eliges un plan de mantenimiento. El Premium trae un panel para que edites tú.

Guárdalo 📌 ¿Tienes otra duda? Déjala en comentarios.

📲 ${WA}

${TAGS_BASE} #preguntasfrecuentes`,
  },
  {
    id: '12', date: '2026-12-23', day: 'Mié 23', time: '12:30 p. m.', format: 'Carrusel', week: 3,
    goal: 'Portafolio: estudio creativo',
    slides: [
      { k: 'cover', kicker: 'Proyecto real', title: 'JP Art Design', sub: 'Sitio web para estudio de arte y diseño' },
      { k: 'shot', img: 'jp-art.webp', title: 'Estética neón con personalidad', text: 'Navegación fluida para contratar servicios de diseño.' },
      cta('Tu marca también merece su web'),
    ],
    caption: `Proyecto real: JP Art Design 🎨

No todas las webs tienen que verse iguales. Para este estudio creativo hicimos un diseño con estética neón, responsivo y con navegación fluida para contratar sus servicios.

Mírala 👉 jp-art-desing.vercel.app

Cada negocio tiene su estilo, y tu web debe reflejarlo. 📲 ${WA}

${TAGS_BASE} #diseñografico #branding #artistasrd`,
  },
  {
    id: '13', date: '2026-12-24', day: 'Jue 24', time: '10:00 a. m.', format: 'Imagen', week: 3,
    goal: 'Cercanía (fecha especial)',
    slides: [
      { k: 'big', kicker: '24 de diciembre', title: 'Feliz Nochebuena 🎄', sub: 'Gracias por apoyar este proyecto. Que la pasen bonito en familia.', festive: true },
    ],
    caption: `Feliz Nochebuena 🎄✨

Gracias a cada persona que este año me escribió, compartió mis publicaciones o confió en mí para su página web.

Que esta noche la pasen bonito, con la familia, buena comida y mucha paz. ❤️

#nochebuena #navidad2026 #republicadominicana`,
  },
  {
    id: '14', date: '2026-12-26', day: 'Sáb 26', time: '11:00 a. m.', format: 'Carrusel', week: 3,
    goal: 'Ingreso recurrente: planes de mantenimiento',
    slides: [
      { k: 'cover', kicker: 'Mantenimiento mensual', title: 'Tu web al día, sin que tú te ocupes', sub: 'Tres planes →' },
      { k: 'price', name: 'Esencial', price: 'RD$500/mes', items: ['Respaldo mensual', 'Revisión de seguridad', 'Cambios menores de texto'] },
      { k: 'price', name: 'Plus', badge: 'Recomendado', price: 'RD$1,000/mes', items: ['Todo lo Esencial', 'Actualización de fotos y precios', 'Reporte de visitas'] },
      { k: 'price', name: 'Total', price: 'RD$2,000/mes', items: ['Todo lo Plus', 'Cambios frecuentes de contenido', 'Soporte prioritario por WhatsApp'] },
      cta('Cancela cuando quieras'),
    ],
    caption: `Una web no es "hacerla y olvidarla" 🛠️

Con un plan de mantenimiento me encargo de todo:

🔹 Esencial — RD$500/mes: respaldo, seguridad y cambios menores
🔹 Plus — RD$1,000/mes: + fotos, precios y reporte de visitas
🔹 Total — RD$2,000/mes: + cambios frecuentes y soporte prioritario

Cuota fija y lo cancelas cuando quieras.

📲 ${WA}

${TAGS_BASE} #mantenimientoweb`,
  },

  // ───────────── SEMANA 4 ─────────────
  {
    id: '15', date: '2026-12-28', day: 'Lun 28', time: '7:00 p. m.', format: 'Carrusel', week: 4,
    goal: 'Educativo: Instagram + web se complementan',
    slides: [
      { k: 'cover', kicker: 'Instagram vs. página web', title: '¿Si ya tengo Instagram, para qué una web?', sub: 'No es una o la otra →' },
      { k: 'list', title: 'Instagram es para', items: ['Mostrar el día a día', 'Conectar con tu comunidad', 'Que te descubran nuevos clientes'] },
      { k: 'list', title: 'Tu web es para', items: ['Aparecer en Google', 'Tener precios e info siempre a mano', 'Que el cliente decida y te escriba', 'Un espacio que es tuyo, no de una app'] },
      cta('Usa las dos'),
    ],
    caption: `"Ya tengo Instagram, ¿para qué quiero una web?" 🤔

📱 Instagram: para mostrar el día a día y que te descubran.
🌐 Tu web: para aparecer en Google, tener toda tu info en un solo lugar y que el cliente decida rápido.

Lo mejor es usar las dos: pon el link de tu web en tu bio y cada visita de Instagram se convierte en un posible cliente.

¿Ya tienes link en tu bio? 👇

📲 ${WA}

${TAGS_BASE} #instagramtips #marketingdigitalrd`,
  },
  {
    id: '16', date: '2026-12-30', day: 'Mié 30', time: '12:30 p. m.', format: 'Carrusel', week: 4,
    goal: 'Checklist guardable para empezar 2027',
    slides: [
      { k: 'cover', kicker: 'Checklist 2027', title: 'Tu negocio en línea antes de enero', sub: 'Guárdalo y ve marcando ✓' },
      { k: 'list', check: true, title: 'Lo básico', items: ['Perfil de Google (Maps) verificado', 'WhatsApp Business con catálogo', 'Link en la bio de Instagram', 'Fotos reales de tu negocio'] },
      { k: 'list', check: true, title: 'El siguiente nivel', items: ['Página web con tus precios', 'Botón de WhatsApp en la web', 'Horarios actualizados en todos lados', 'Reseñas de tus clientes en Google'] },
      cta('Te ayudo con la página'),
    ],
    caption: `Checklist para empezar 2027 con tu negocio en línea ✅

LO BÁSICO
☑️ Perfil de Google (Maps) verificado
☑️ WhatsApp Business con catálogo
☑️ Link en la bio de Instagram
☑️ Fotos reales de tu negocio

EL SIGUIENTE NIVEL
☑️ Página web con tus precios
☑️ Botón de WhatsApp en la web
☑️ Horarios actualizados en todos lados
☑️ Reseñas de clientes en Google

Guárdalo 📌 ¿Cuántos tienes ya? Dímelo en comentarios.

📲 ${WA}

${TAGS_BASE} #checklist #nuevoaño`,
  },
  {
    id: '17', date: '2026-12-31', day: 'Jue 31', time: '10:00 a. m.', format: 'Imagen', week: 4,
    goal: 'Cierre de año (cercanía)',
    slides: [
      { k: 'big', kicker: 'Hasta pronto, 2026', title: 'Feliz Año Nuevo 2027 🥂', sub: 'Que el próximo año tu negocio llegue más lejos.', festive: true },
    ],
    caption: `¡Feliz Año Nuevo! 🥂✨

Gracias por acompañarme en este 2026. Que el 2027 venga con salud, paz y muchas metas cumplidas… y que tu negocio llegue más lejos que nunca.

Nos vemos en enero con más proyectos 🚀

#felizañonuevo #2027 #republicadominicana`,
  },
]

export const stories = [
  { week: 1, ideas: ['Encuesta: "¿Tu negocio tiene página web? Sí / Todavía no"', 'Comparte cada post del feed a tu historia con el sticker "Nuevo post"', 'Caja de preguntas: "Pregúntame lo que quieras sobre páginas web"', 'Video corto tuyo trabajando en la laptop'] },
  { week: 2, ideas: ['Antes/después: boceto vs. web terminada de DJ Casper', 'Encuesta: "¿Reservas por DM o por WhatsApp?"', 'Responde 2–3 preguntas de la caja de la semana 1', 'Sticker de enlace a tu web'] },
  { week: 3, ideas: ['"Un día conmigo" diseñando una web', 'Cuenta regresiva para Nochebuena', 'Recordatorio de los planes de mantenimiento con sticker de enlace', 'Comparte la reseña o mensaje de un cliente real (con su permiso)'] },
  { week: 4, ideas: ['Encuesta: "¿Qué meta tienes para 2027?"', 'Resumen de tus 3 proyectos del año', 'Sticker de enlace a la checklist del 30', 'Mensaje de Año Nuevo en video'] },
]
