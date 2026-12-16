/** Presentación de la bitácora activity_logs (probada en activity.test.ts) */

export interface ActivityLog {
  id: number
  occurred_at: string
  actor_id: string | null
  action: 'insert' | 'update' | 'delete'
  entity: string
  entity_id: string | null
  changes: Record<string, unknown> | null
}

export const activityActions: Record<string, string> = { insert: 'Creó', update: 'Modificó', delete: 'Eliminó' }

export const activityEntities: Record<string, string> = {
  clients: 'Clientes',
  quotations: 'Cotizaciones',
  transactions: 'Finanzas',
  invoices: 'Facturación',
  maintenance_contracts: 'Mantenimiento',
  services: 'Servicios',
  settings: 'Configuración',
  profiles: 'Usuarios y roles',
  role_permissions: 'Permisos',
  leads: 'Solicitudes',
  opportunities: 'Oportunidades',
  contacts: 'Contactos',
}

/** Nombres legibles de los campos más comunes; el resto se muestra tal cual */
const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre', full_name: 'Nombre', role: 'Rol', status: 'Estado', email: 'Correo', phone: 'Teléfono',
  amount: 'Monto', type: 'Tipo', date: 'Fecha', category: 'Categoría', description: 'Descripción', method: 'Método',
  title: 'Título', discount: 'Descuento', valid_until: 'Vigencia', issue_date: 'Emisión', sent_at: 'Enviada', accepted_at: 'Aceptada',
  monthly_fee: 'Cuota mensual', plan: 'Plan', base_price: 'Precio base', active: 'Activo', notes: 'Notas',
  role_code: 'Rol', permission_code: 'Permiso', client_id: 'Cliente', project_id: 'Proyecto',
  stage: 'Etapa', value: 'Valor', probability: 'Probabilidad', expected_close: 'Cierre esperado', lost_reason: 'Motivo',
  assigned_to: 'Responsable', owner_id: 'Responsable', rnc: 'RNC', kind: 'Tipo', is_primary: 'Principal', position: 'Cargo',
}
export const fieldLabel = (k: string) => FIELD_LABELS[k] ?? k

/** Campos técnicos que no aportan al lector */
const HIDDEN = new Set(['id', 'created_at', 'updated_at'])

const show = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '(vacío)'
  if (typeof v === 'object') return JSON.stringify(v)
  const s = String(v)
  return s.length > 120 ? `${s.slice(0, 117)}…` : s
}

export interface ChangeLine { field: string; before?: string; after: string }

/**
 * Convierte `changes` en líneas legibles:
 * - update: { campo: { antes, despues } } → «antes → después»
 * - insert/delete: la fila completa → campo: valor (sin campos técnicos ni vacíos)
 */
export function describeChanges(log: Pick<ActivityLog, 'action' | 'changes'>): ChangeLine[] {
  const c = log.changes
  if (!c || typeof c !== 'object') return []
  if (log.action === 'update') {
    return Object.entries(c)
      .filter(([k]) => !HIDDEN.has(k))
      .map(([field, v]) => {
        const pair = (v ?? {}) as { antes?: unknown; despues?: unknown }
        return { field: fieldLabel(field), before: show(pair.antes), after: show(pair.despues) }
      })
  }
  return Object.entries(c)
    .filter(([k, v]) => !HIDDEN.has(k) && v !== null && v !== '')
    .map(([field, v]) => ({ field: fieldLabel(field), after: show(v) }))
}
