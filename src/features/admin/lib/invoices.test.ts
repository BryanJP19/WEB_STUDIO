import { describe, expect, it } from 'vitest'
import { agingBucket, agingReport, byCategory, invoiceCode, paymentStatus } from './invoices'
import { toCSV } from './csv'

describe('invoiceCode', () => {
  it('rellena con ceros', () => {
    expect(invoiceCode(7)).toBe('FAC-0007')
    expect(invoiceCode(12345)).toBe('FAC-12345')
  })
})

describe('paymentStatus (misma regla que invoice_summary)', () => {
  const today = '2026-12-16'
  it('borrador y anulada no dependen de los pagos', () => {
    expect(paymentStatus('borrador', 100, 100, '2026-01-01', today)).toBe('borrador')
    expect(paymentStatus('anulada', 100, 0, '2026-01-01', today)).toBe('anulada')
  })
  it('pagada aunque esté vencida', () => {
    expect(paymentStatus('emitida', 100, 100, '2026-01-01', today)).toBe('pagada')
  })
  it('vencida antes que parcial', () => {
    expect(paymentStatus('emitida', 100, 40, '2026-12-15', today)).toBe('vencida')
    expect(paymentStatus('emitida', 100, 40, today, today)).toBe('parcial')
    expect(paymentStatus('emitida', 100, 0, '2026-12-20', today)).toBe('pendiente')
  })
})

describe('antigüedad de saldos', () => {
  it('tramos', () => {
    expect([0, -3, 1, 30, 31, 60, 61, 90, 91].map(agingBucket)).toEqual(['al_dia', 'al_dia', 'd1_30', 'd1_30', 'd31_60', 'd31_60', 'd61_90', 'd61_90', 'd90'])
  })
  it('solo emitidas con saldo', () => {
    const r = agingReport([
      { status: 'emitida', balance: '1000.10', days_overdue: 0 },
      { status: 'emitida', balance: 500, days_overdue: 45 },
      { status: 'emitida', balance: 250.2, days_overdue: 50 },
      { status: 'emitida', balance: 0, days_overdue: 100 },
      { status: 'anulada', balance: 900, days_overdue: 100 },
      { status: 'borrador', balance: 900, days_overdue: 0 },
    ])
    expect(r.al_dia).toEqual({ amount: 1000.1, count: 1 })
    expect(r.d31_60).toEqual({ amount: 750.2, count: 2 })
    expect(r.d90).toEqual({ amount: 0, count: 0 })
  })
})

describe('byCategory', () => {
  it('agrupa sin distinguir mayúsculas y ordena de mayor a menor', () => {
    expect(byCategory([{ category: 'Hosting', amount: 300 }, { category: 'hosting ', amount: '200' }, { category: 'Publicidad', amount: 500 }, { category: '', amount: 0 }])).toEqual([
      { category: 'hosting', amount: 500, share: 50 },
      { category: 'publicidad', amount: 500, share: 50 },
      { category: 'sin categoría', amount: 0, share: 0 },
    ])
  })
})

describe('toCSV', () => {
  const cols = [{ header: 'Concepto', value: (r: { c: string; m: number }) => r.c }, { header: 'Monto', value: (r: { c: string; m: number }) => r.m }]
  it('BOM, «;», decimales con coma y comillas cuando hace falta', () => {
    expect(toCSV([{ c: 'Pago; parcial "A"', m: 1500.5 }], cols)).toBe('\uFEFFConcepto;Monto\r\n"Pago; parcial ""A""";1500,5')
  })
  it('neutraliza fórmulas en texto, no en números negativos', () => {
    expect(toCSV([{ c: '=HYPERLINK("x")', m: -20 }], cols).split('\r\n')[1]).toBe('"\'=HYPERLINK(""x"")";-20')
  })
})
