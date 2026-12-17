import { describe, expect, it } from 'vitest'
import { canChangeRole, canEnterPanel, canSeeMoney, canUse, hasPermission, isPendingRole } from './roles'

describe('canEnterPanel', () => {
  it('admite al equipo interno (todos sus módulos ya están abiertos)', () => {
    expect(canEnterPanel('desarrollador')).toBe(true)
    expect(canEnterPanel('soporte')).toBe(true)
    expect(canEnterPanel('superadmin')).toBe(true)
    expect(canEnterPanel('admin')).toBe(true)
    expect(canEnterPanel('comercial')).toBe(true)
    expect(canEnterPanel('finanzas')).toBe(true)
  })
  it('rechaza el resto de roles y la ausencia de perfil', () => {
    for (const r of ['cliente', 'staff', 'viewer', '', null, undefined]) {
      expect(canEnterPanel(r)).toBe(false)
    }
  })
})

describe('hasPermission', () => {
  const perms = new Set(['crm.ver'])
  it('superadmin tiene todo', () => expect(hasPermission('superadmin', new Set(), 'finanzas.ver')).toBe(true))
  it('el resto solo lo que tiene', () => {
    expect(hasPermission('comercial', perms, 'crm.ver')).toBe(true)
    expect(hasPermission('comercial', perms, 'finanzas.ver')).toBe(false)
  })
})

describe('canChangeRole (igual que el trigger guard_profile_role)', () => {
  const superadmin = { id: 's', role: 'superadmin', canAdminister: true }
  const admin = { id: 'a', role: 'admin', canAdminister: true }
  const dev = { id: 'd', role: 'desarrollador', canAdminister: false }
  const user = { id: 'u', role: 'viewer' }

  it('nadie cambia su propio rol', () => {
    expect(canChangeRole(superadmin, { id: 's', role: 'superadmin' }, 'admin')).toBe(false)
  })
  it('superadmin asigna cualquier rol', () => {
    expect(canChangeRole(superadmin, user, 'admin')).toBe(true)
    expect(canChangeRole(superadmin, { id: 'a', role: 'admin' }, 'viewer')).toBe(true)
  })
  it('admin asigna roles no administrativos', () => {
    expect(canChangeRole(admin, user, 'soporte')).toBe(true)
    expect(canChangeRole(admin, user, 'admin')).toBe(false)
    expect(canChangeRole(admin, { id: 's', role: 'superadmin' }, 'viewer')).toBe(false)
  })
  it('sin usuarios.administrar no cambia nada', () => {
    expect(canChangeRole(dev, user, 'soporte')).toBe(false)
  })
  it('elegir el mismo rol no es un cambio', () => {
    expect(canChangeRole(superadmin, user, 'viewer')).toBe(false)
  })
})

describe('isPendingRole', () => {
  it('una cuenta nueva (viewer) o sin perfil está pendiente', () => {
    expect(isPendingRole('viewer')).toBe(true)
    expect(isPendingRole(null)).toBe(true)
  })
  it('con cualquier rol asignado ya no lo está', () => {
    for (const r of ['superadmin', 'admin', 'comercial', 'cliente', 'staff']) expect(isPendingRole(r)).toBe(false)
  })
})

describe('canUse', () => {
  const com = new Set(['crm.ver', 'crm.crear', 'cotizaciones.ver', 'dashboard.ver'])
  it('comercial usa CRM y cotizaciones', () => {
    expect(canUse('comercial', com, 'crm.ver')).toBe(true)
    expect(canUse('comercial', com, 'cotizaciones.ver')).toBe(true)
    expect(canUse('comercial', com, 'crm.eliminar')).toBe(false)
  })
  it('finanzas usa facturación y finanzas', () => {
    const fin = new Set(['facturacion.ver', 'facturacion.crear', 'finanzas.ver'])
    expect(canUse('finanzas', fin, 'facturacion.crear')).toBe(true)
    expect(canUse('finanzas', fin, 'finanzas.ver')).toBe(true)
    expect(canUse('finanzas', fin, 'facturacion.aprobar')).toBe(false)
  })
  it('desarrollador usa proyectos y tareas, nunca dinero', () => {
    const dev = new Set(['dashboard.ver', 'proyectos.ver', 'proyectos.editar', 'tareas.ver', 'tareas.crear', 'tareas.editar'])
    const can = (c: string) => canUse('desarrollador', dev, c)
    expect(can('tareas.crear')).toBe(true)
    expect(can('proyectos.editar')).toBe(true)
    expect(can('tareas.eliminar')).toBe(false)
    expect(canSeeMoney(can)).toBe(false)
    expect(canSeeMoney((c) => canUse('comercial', new Set(['cotizaciones.ver']), c))).toBe(true)
  })
  it('administradores usan cualquier módulo con permiso', () => {
    expect(canUse('admin', new Set(['cotizaciones.ver']), 'cotizaciones.ver')).toBe(true)
    expect(canUse('superadmin', new Set(), 'finanzas.ver')).toBe(true)
  })
})
