import { describe, expect, it } from 'vitest'
import en from './en.json'
import fr from './fr.json'
import ht from './ht.json'
import { googleTranslateUrl } from './language'
import { translate } from './translator'

const dict = en as Record<string, string>

describe('traducciones', () => {
  it('todos los idiomas tienen los mismos textos y números', () => {
    const count = (s: string) => s.split('#').length
    for (const other of [en, fr, ht] as Record<string, string>[]) {
      expect(Object.keys(other).sort()).toEqual(Object.keys(en).sort())
      for (const [k, v] of Object.entries(other)) expect(count(v), k).toBe(count(k))
    }
  })
  it('conserva cifras y espacios', () => {
    expect(translate('Desde RD$4,500', dict)).toBe('From RD$4,500')
    expect(translate('3 a 5 días hábiles', dict)).toBe('3 to 5 business days')
    expect(translate(' tu negocio.', dict)).toBe(' your business.')
  })
  it('traduce listas unidas con comas', () => {
    expect(translate('Pasarela de pagos, Automatizaciones', dict)).toBe('Payment gateway, Automations')
  })
  it('deja igual lo que no conoce', () => {
    expect(translate('Texto nuevo sin traducir', dict)).toBe('Texto nuevo sin traducir')
  })
  it('enlaza a Google sin arrastrar el idioma elegido', () => {
    expect(googleTranslateUrl('https://a.do/x?lang=en', 'de')).toBe('https://translate.google.com/translate?sl=es&tl=de&u=https%3A%2F%2Fa.do%2Fx')
  })
})
