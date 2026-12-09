import { addons, hostingOptions, projectTypes } from '@/config/pricing'
import { waMessage } from '@/services/whatsapp'
import { formatDOP } from '@/utils/format'
import type { QuoteResult } from './calculator'
import type { QuoteFormData } from './schema'

/** Resumen de la cotización listo para enviar por WhatsApp */
export function buildQuoteWhatsApp(data: QuoteFormData, result: QuoteResult) {
  const type = projectTypes.find((t) => t.id === data.projectType)?.label
  const extras = data.addons.map((id) => addons.find((a) => a.id === id)?.label).filter(Boolean).join(', ')
  return waMessage('Hola Bryan, solicito una cotización desde la web.', [
    ['Nombre', data.name],
    ['Correo', data.email],
    ['Teléfono', data.phone],
    ['Negocio', data.businessType],
    ['Proyecto', type],
    ['Páginas', data.pages],
    ['Secciones', data.sections],
    ['Funciones', extras || 'Ninguna adicional'],
    ['Dominio/hosting', hostingOptions.find((h) => h.id === data.hosting)?.label],
    ['Mantenimiento', result.monthly ? `${result.monthly.name} (${result.monthly.from ? 'desde ' : ''}${formatDOP(result.monthly.price)}/mes)` : 'No por ahora'],
    ['Estimado preliminar', `${formatDOP(result.min)} – ${formatDOP(result.max)}${result.toReview.length ? ' + funciones a evaluar' : ''}`],
    ['Detalles', data.description],
  ])
}
