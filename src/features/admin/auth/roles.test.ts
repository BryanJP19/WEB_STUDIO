import { describe, expect, it } from 'vitest'
import { canEnterPanel } from './roles'

describe('canEnterPanel', () => {
  it('admite superadmin y admin', () => {
    expect(canEnterPanel('superadmin')).toBe(true)
    expect(canEnterPanel('admin')).toBe(true)
  })
  it('rechaza el resto de roles y la ausencia de perfil', () => {
    for (const r of ['comercial', 'finanzas', 'desarrollador', 'soporte', 'cliente', 'staff', 'viewer', '', null, undefined]) {
      expect(canEnterPanel(r)).toBe(false)
    }
  })
})
