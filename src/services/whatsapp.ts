import { site } from '@/config/site'

/** Enlace wa.me con el mensaje ya escrito. Codifica el texto de forma segura. */
export const waLink = (text: string, phone: string = site.whatsapp) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`

/** Mensaje con líneas "*Etiqueta:* valor", omitiendo valores vacíos */
export const waMessage = (intro: string, fields: [label: string, value: string | number | undefined | null][]) =>
  [intro, ...fields.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '').map(([k, v]) => `*${k}:* ${String(v).trim()}`)].join('\n')
