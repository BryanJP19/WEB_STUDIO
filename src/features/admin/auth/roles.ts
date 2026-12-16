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
 * Roles que hoy pueden entrar al panel. Los demás roles internos se habilitarán
 * módulo a módulo cuando sus políticas RLS usen has_permission() (fase 2+);
 * dejarlos entrar antes solo les mostraría errores de permiso.
 */
const PANEL_ROLES: readonly string[] = ['superadmin', 'admin']

export const canEnterPanel = (role: string | null | undefined): boolean =>
  role != null && PANEL_ROLES.includes(role)

/** Cuenta registrada que todavía no tiene un rol asignado por el administrador */
export const isPendingRole = (role: string | null | undefined): boolean => role == null || role === 'viewer'

/** ¿Tiene el permiso? El superadministrador los tiene todos (igual que en la base). */
export const hasPermission = (role: string | null | undefined, permissions: ReadonlySet<string>, code: string): boolean =>
  role === 'superadmin' || permissions.has(code)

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
