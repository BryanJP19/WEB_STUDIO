import type { BadgeTone } from '@/components/ui'

type LabelMap = Record<string, { label: string; tone: BadgeTone }>

export const projectStatus: LabelMap = {
  prospecto: { label: 'Prospecto', tone: 'neutral' },
  cotizacion: { label: 'Cotización', tone: 'info' },
  pendiente_anticipo: { label: 'Pendiente de anticipo', tone: 'warning' },
  en_diseno: { label: 'En diseño', tone: 'accent' },
  en_desarrollo: { label: 'En desarrollo', tone: 'accent' },
  en_revision: { label: 'En revisión', tone: 'info' },
  en_pruebas: { label: 'En pruebas', tone: 'info' },
  completado: { label: 'Completado', tone: 'success' },
  entregado: { label: 'Entregado', tone: 'success' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
}
/** Estados de una tarea, en el orden del tablero */
export const taskStatus: LabelMap = {
  pendiente: { label: 'Pendiente', tone: 'neutral' },
  en_progreso: { label: 'En progreso', tone: 'accent' },
  en_revision: { label: 'En revisión', tone: 'info' },
  bloqueada: { label: 'Bloqueada', tone: 'danger' },
  completada: { label: 'Completada', tone: 'success' },
}
export const taskPriority: LabelMap = {
  baja: { label: 'Baja', tone: 'neutral' },
  media: { label: 'Media', tone: 'info' },
  alta: { label: 'Alta', tone: 'warning' },
  urgente: { label: 'Urgente', tone: 'danger' },
}
export const ticketStatus: LabelMap = {
  abierto: { label: 'Abierto', tone: 'accent' },
  en_progreso: { label: 'En progreso', tone: 'info' },
  esperando_cliente: { label: 'Esperando al cliente', tone: 'warning' },
  resuelto: { label: 'Resuelto', tone: 'success' },
  cerrado: { label: 'Cerrado', tone: 'neutral' },
}
export const openTicketStatuses = ['abierto', 'en_progreso', 'esperando_cliente']
export const ticketCategories: Record<string, string> = { error: 'Algo no funciona', cambio: 'Cambio o mejora', consulta: 'Consulta', contenido: 'Actualizar contenido', facturacion: 'Facturación', otro: 'Otro' }
export const ticketChannels: Record<string, string> = { portal: 'Portal', whatsapp: 'WhatsApp', correo: 'Correo', telefono: 'Teléfono', interno: 'Interno' }
/** Estados que cuentan como proyecto en curso */
export const activeProjectStatuses = ['pendiente_anticipo', 'en_diseno', 'en_desarrollo', 'en_revision', 'en_pruebas']

export const quotationStatus: LabelMap = {
  borrador: { label: 'Borrador', tone: 'neutral' },
  pendiente_revision: { label: 'Pendiente de revisión', tone: 'warning' },
  enviada: { label: 'Enviada', tone: 'info' },
  vista: { label: 'Vista por el cliente', tone: 'accent' },
  aceptada: { label: 'Aceptada', tone: 'success' },
  rechazada: { label: 'Rechazada', tone: 'danger' },
  vencida: { label: 'Vencida', tone: 'warning' },
  convertida: { label: 'Convertida en proyecto', tone: 'success' },
}
/** Estados que el editor puede asignar («vista» y «convertida» los pone el sistema) */
export const editableQuotationStatuses = ['borrador', 'pendiente_revision', 'enviada', 'aceptada', 'rechazada', 'vencida']
/** Enviada al cliente y esperando respuesta */
export const openQuotationStatuses = ['enviada', 'vista']
/** Ya no se edita: se duplica */
export const lockedQuotationStatuses = ['aceptada', 'convertida']

export const serviceKinds: Record<string, string> = { servicio: 'Servicio', producto: 'Producto', paquete: 'Paquete', adicional: 'Adicional', mantenimiento: 'Mantenimiento' }
export const serviceUnits: Record<string, string> = { proyecto: 'proyecto', mes: 'mes', pagina: 'página', hora: 'hora', unidad: 'unidad' }

export const clientStatus: LabelMap = {
  prospecto: { label: 'Prospecto', tone: 'neutral' },
  activo: { label: 'Activo', tone: 'success' },
  inactivo: { label: 'Inactivo', tone: 'warning' },
}

export const leadStatus: LabelMap = {
  nuevo: { label: 'Nuevo', tone: 'accent' },
  contactado: { label: 'Contactado', tone: 'info' },
  convertido: { label: 'Convertido', tone: 'success' },
  descartado: { label: 'Descartado', tone: 'neutral' },
}

export const maintenanceStatus: LabelMap = {
  activo: { label: 'Activo', tone: 'success' },
  pausado: { label: 'Pausado', tone: 'warning' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
}

export const maintenancePlanLabels: Record<string, string> = { esencial: 'Esencial', negocio: 'Negocio', premium: 'Premium' }
export const transactionMethods: Record<string, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', otro: 'Otro' }

/** Estado de pago de una factura (lo calcula la vista invoice_summary) */
export const invoicePaymentStatus: LabelMap = {
  borrador: { label: 'Borrador', tone: 'neutral' },
  pendiente: { label: 'Pendiente de pago', tone: 'info' },
  parcial: { label: 'Pago parcial', tone: 'warning' },
  pagada: { label: 'Pagada', tone: 'success' },
  vencida: { label: 'Vencida', tone: 'danger' },
  anulada: { label: 'Anulada', tone: 'neutral' },
}
export const invoiceKinds: Record<string, string> = { manual: 'Manual', total: 'Total de la cotización', anticipo: 'Anticipo', resto: 'Saldo de la cotización' }
/** Sugerencias (la categoría es texto libre) */
export const expenseCategories = ['hosting', 'dominios', 'herramientas', 'publicidad', 'subcontratación', 'equipo', 'transporte', 'impuestos', 'otros']
export const incomeCategories = ['proyecto', 'mantenimiento', 'hosting', 'otros']
export const leadSources: Record<string, string> = { contacto: 'Formulario de contacto', cotizador: 'Cotizador', plantilla: 'Plantilla', whatsapp: 'WhatsApp', chat_ia: 'Asistente IA (web)' }

export const toOptions = (map: LabelMap | Record<string, string>) =>
  Object.entries(map).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))

// WhatsApp (fase 8)
export const waConversationStatus: LabelMap = { abierta: { label: 'Abierta', tone: 'accent' }, cerrada: { label: 'Cerrada', tone: 'neutral' } }
export const waMessageStatus: Record<string, string> = { recibido: 'Recibido', pendiente: 'Enviando…', enviado: 'Enviado', entregado: 'Entregado', leido: 'Leído', fallido: 'No se envió' }
export const waKinds: Record<string, string> = {
  texto: 'Texto', imagen: 'Imagen', audio: 'Audio', video: 'Video', documento: 'Documento', sticker: 'Sticker',
  ubicacion: 'Ubicación', contacto: 'Contacto', reaccion: 'Reacción', boton: 'Botón', plantilla: 'Plantilla', otro: 'Mensaje',
}
