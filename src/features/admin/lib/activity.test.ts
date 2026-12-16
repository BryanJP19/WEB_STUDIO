import { describe, expect, it } from 'vitest'
import { describeChanges } from './activity'

describe('describeChanges', () => {
  it('update: antes → después, sin campos técnicos', () => {
    const lines = describeChanges({ action: 'update', changes: { role: { antes: 'viewer', despues: 'soporte' }, updated_at: { antes: 'a', despues: 'b' } } })
    expect(lines).toEqual([{ field: 'Rol', before: 'viewer', after: 'soporte' }])
  })
  it('insert: la fila sin vacíos ni técnicos', () => {
    const lines = describeChanges({ action: 'insert', changes: { id: 'x', name: 'Ana', notes: null, amount: 500 } })
    expect(lines).toEqual([{ field: 'Nombre', after: 'Ana' }, { field: 'Monto', after: '500' }])
  })
  it('valores nulos en update se muestran como vacío', () => {
    expect(describeChanges({ action: 'update', changes: { notes: { antes: null, despues: 'hola' } } })[0]?.before).toBe('(vacío)')
  })
  it('textos largos se recortan', () => {
    const after = describeChanges({ action: 'insert', changes: { notes: 'x'.repeat(300) } })[0]?.after
    expect(after?.length).toBe(118)
  })
  it('sin cambios', () => expect(describeChanges({ action: 'delete', changes: null })).toEqual([]))
})
