import { describe, expect, it } from 'vitest'
import { waLink, waMessage } from './whatsapp'

describe('WhatsApp', () => {
  it('construye el enlace wa.me limpiando el número y codificando el texto', () => {
    const url = waLink('Hola & adiós?\nSí', '+1 (809) 405-0662')
    expect(url.startsWith('https://wa.me/18094050662?text=')).toBe(true)
    expect(decodeURIComponent(url.split('text=')[1]!)).toBe('Hola & adiós?\nSí')
  })
  it('omite campos vacíos y recorta valores', () => {
    expect(waMessage('Hola', [['Nombre', ' Ana '], ['Correo', ''], ['Extra', null], ['Páginas', 0]])).toBe('Hola\n*Nombre:* Ana\n*Páginas:* 0')
  })
})
