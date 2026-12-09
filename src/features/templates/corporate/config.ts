import { studio, type SectionToggles, type TemplateBusiness } from '../shared'

export type CorporateSection = 'areas' | 'approach' | 'team' | 'process' | 'faq' | 'contact'

export interface CorporateConfig {
  business: TemplateBusiness
  sections?: SectionToggles<CorporateSection>
  hero: { eyebrow: string; title: string; text: string; primaryCta: string }
  areas: { title: string; text: string; points: string[] }[]
  approach: { title: string; paragraphs: string[]; values: { title: string; text: string }[] }
  team: { name: string; role: string; bio: string }[]
  process: { title: string; text: string }[]
  faqs: { q: string; a: string }[]
  consultationTopics: string[]
}

/** Configuración de DEMO: firma ficticia, solo con fines ilustrativos */
export const corporateDemo: CorporateConfig = {
  business: {
    name: 'Ríos & Asociados',
    tagline: 'Asesoría legal y fiscal para empresas',
    whatsapp: studio.whatsapp,
    phoneDisplay: '(809) 000-0000',
    email: 'contacto@ejemplo.com',
    address: 'Av. Ejemplo 100, Santo Domingo',
    hours: [{ days: 'Lunes a viernes', time: '8:30 a. m. – 5:30 p. m.' }],
  },
  hero: {
    eyebrow: 'Firma de asesoría empresarial',
    title: 'Decisiones legales y fiscales con la tranquilidad de estar bien asesorado',
    text: 'Acompañamos a empresas y emprendedores en la constitución, el cumplimiento fiscal y la contratación, con respuestas claras y plazos definidos.',
    primaryCta: 'Agendar una consulta',
  },
  areas: [
    { title: 'Derecho corporativo', text: 'Constitución de sociedades, actas y gobierno corporativo.', points: ['Constitución de SRL', 'Modificaciones estatutarias', 'Registro mercantil'] },
    { title: 'Asesoría fiscal', text: 'Planificación y cumplimiento ante la autoridad tributaria.', points: ['Declaraciones juradas', 'Planificación fiscal', 'Atención de requerimientos'] },
    { title: 'Contratos', text: 'Redacción y revisión de contratos comerciales y laborales.', points: ['Contratos de servicios', 'Acuerdos de confidencialidad', 'Contratos laborales'] },
    { title: 'Laboral', text: 'Prevención de conflictos y cumplimiento de normas laborales.', points: ['Reglamentos internos', 'Desvinculaciones', 'Auditoría laboral'] },
  ],
  approach: {
    title: 'Un enfoque práctico, sin tecnicismos',
    paragraphs: ['Explicamos cada paso en lenguaje claro y con honorarios definidos desde el inicio.', 'Cada cliente tiene un responsable asignado y recibe actualizaciones por escrito.'],
    values: [
      { title: 'Claridad', text: 'Propuestas con alcance y costes por escrito.' },
      { title: 'Prevención', text: 'Anticipamos riesgos antes de que se conviertan en problemas.' },
      { title: 'Confidencialidad', text: 'Manejo reservado de la información de tu empresa.' },
    ],
  },
  team: [
    { name: 'Lcda. Ana Ríos', role: 'Socia fundadora', bio: 'Derecho corporativo y societario.' },
    { name: 'Lcdo. Marco Peña', role: 'Socio', bio: 'Asesoría fiscal y tributaria.' },
    { name: 'Lcda. Carla Gómez', role: 'Asociada', bio: 'Derecho laboral y contratos.' },
  ],
  process: [
    { title: 'Consulta inicial', text: 'Escuchamos el caso y definimos el alcance.' },
    { title: 'Propuesta', text: 'Honorarios y plazos por escrito.' },
    { title: 'Ejecución', text: 'Avances documentados en cada etapa.' },
    { title: 'Seguimiento', text: 'Acompañamiento posterior para evitar contingencias.' },
  ],
  faqs: [
    { q: '¿La primera consulta tiene costo?', a: 'Se informa al agendar. Depende del tipo de caso.' },
    { q: '¿Atienden de forma virtual?', a: 'Sí, por videollamada o de forma presencial con cita previa.' },
  ],
  consultationTopics: ['Derecho corporativo', 'Asesoría fiscal', 'Contratos', 'Laboral', 'Otro'],
}
