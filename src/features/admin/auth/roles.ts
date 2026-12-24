/**
 * Roles y permisos del panel. La autorización real la hacen RLS y las funciones
 * de la base de datos (has_permission); esto solo decide qué muestra la interfaz.
 * Ver supabase/migrations/20261216000000_roles_permisos_auditoria.sql
 */
export type RoleCode =
  | 'superadmin' | 'admin' | 'comercial' | 'finanzas' | 'desarrollador' | 'soporte' | 'cliente'
  | 'staff' | 'viewer'

export const roleLabels: Record<RoleCode, string> = {
  superadmin: 'Superadministrador',
  admin: 'Administrador',
  comercial: 'Gerente comercial',
  finanzas: 'Finanzas',
  desarrollador: 'Desarrollador',
  soporte: 'Soporte',
  cliente: 'Cliente',
  staff: 'Personal (heredado)',
  viewer: 'Pendiente de aprobación',
}

/** Roles que solo un superadministrador puede asignar o retirar */
export const ADMIN_ROLES: readonly string[] = ['superadmin', 'admin']

/**
 * Roles que hoy pueden entrar al panel. Cada rol se habilita cuando al menos uno
 * de sus módulos tiene políticas RLS con has_permission() (ver READY_MODULES);
 * dejarlo entrar antes solo le mostraría errores de permiso.
 */
const PANEL_ROLES: readonly string[] = ['superadmin', 'admin', 'comercial', 'finanzas', 'desarrollador', 'soporte']

/**
 * Módulos cuyas políticas RLS ya usan has_permission() y funcionan para cualquier
 * rol con el permiso. Los demás siguen siendo solo de administradores hasta su fase.
 */
export const READY_MODULES: ReadonlySet<string> = new Set(['dashboard', 'crm', 'cotizaciones', 'facturacion', 'finanzas', 'proyectos', 'tareas', 'soporte', 'suscripciones', 'usuarios', 'auditoria', 'whatsapp', 'ia'])

export const canEnterPanel = (role: string | null | undefined): boolean =>
  role != null && PANEL_ROLES.includes(role)

/** Cuenta registrada que todavía no tiene un rol asignado por el administrador */
export const isPendingRole = (role: string | null | undefined): boolean => role == null || role === 'viewer'

/** ¿Tiene el permiso? El superadministrador los tiene todos (igual que en la base). */
export const hasPermission = (role: string | null | undefined, permissions: ReadonlySet<string>, code: string): boolean =>
  role === 'superadmin' || permissions.has(code)

/**
 * ¿Puede usar esa función en el panel? Tener el permiso y, si no es administrador,
 * que el módulo ya esté abierto a roles (si no, la base le devolvería vacío o error).
 */
export const canUse = (role: string | null | undefined, permissions: ReadonlySet<string>, code: string): boolean =>
  hasPermission(role, permissions, code) && (ADMIN_ROLES.includes(role ?? '') || READY_MODULES.has(code.split('.')[0] ?? ''))

/**
 * ¿Puede `actor` cambiar el rol de `target` a `next`? Replica el trigger
 * guard_profile_role para no ofrecer en la interfaz lo que la base rechazará.
 */
export function canChangeRole(
  actor: { id: string; role: string; canAdminister: boolean },
  target: { id: string; role: string },
  next: string,
): boolean {
  if (target.id === actor.id || next === target.role) return false
  if (!actor.canAdminister) return false
  if ((ADMIN_ROLES.includes(target.role) || ADMIN_ROLES.includes(next)) && actor.role !== 'superadmin') return false
  return true
}

/**
 * ¿Puede ver importes de proyectos? Misma regla que can_see_money() en la base.
 * Un desarrollador o soporte nunca ve montos (ni la base se los devuelve).
 */
export const canSeeMoney = (can: (code: string) => boolean): boolean =>
  can('finanzas.ver') || can('facturacion.ver') || can('cotizaciones.ver')
