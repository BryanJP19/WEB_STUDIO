/**
 * Roles del panel. La autorización real la hacen RLS y las funciones de la base
 * de datos (has_permission); esto solo decide qué muestra la interfaz.
 * Ver supabase/migrations/20261216000000_roles_permisos_auditoria.sql
 */
export type RoleCode =
  | 'superadmin' | 'admin' | 'comercial' | 'finanzas' | 'desarrollador' | 'soporte' | 'cliente'
  | 'staff' | 'viewer'

/**
 * Roles que hoy pueden entrar al panel. Los demás roles internos se habilitarán
 * módulo a módulo cuando sus políticas RLS usen has_permission() (fase 2+);
 * dejarlos entrar antes solo les mostraría errores de permiso.
 */
const PANEL_ROLES: readonly string[] = ['superadmin', 'admin']

export const canEnterPanel = (role: string | null | undefined): boolean =>
  role != null && PANEL_ROLES.includes(role)
