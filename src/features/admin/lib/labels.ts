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
/** Estados que cuentan como proyecto en curso */
export const activeProjectStatuses = ['pendiente_anticipo', 'en_diseno', 'en_desarrollo', 'en_revision', 'en_pruebas']

export const quotationStatus: LabelMap = {
  borrador: { label: 'Borrador', tone: 'neutral' },
  enviada: { label: 'Enviada', tone: 'info' },
  aceptada: { label: 'Aceptada', tone: 'success' },
  rechazada: { label: 'Rechazada', tone: 'danger' },
  vencida: { label: 'Vencida', tone: 'warning' },
}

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
export const leadSources: Record<string, string> = { contacto: 'Formulario de contacto', cotizador: 'Cotizador', plantilla: 'Plantilla' }

export const toOptions = (map: LabelMap | Record<string, string>) =>
  Object.entries(map).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))
