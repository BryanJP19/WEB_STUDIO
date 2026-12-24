import { beforeEach, describe, expect, it } from 'vitest'
import { clearChat, loadChat, saveChat, visitorId } from './chatStore'

class MemoryStorage {
  private m = new Map<string, string>()
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}

describe('chatStore', () => {
  beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage() })
  it('el identificador del visitante es estable', () => {
    const a = visitorId()
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(visitorId()).toBe(a)
  })
  it('guarda y recupera la conversación; caduca a las 24 h', () => {
    saveChat('c1', [{ role: 'user', content: 'hola' }])
    expect(loadChat()?.conversationId).toBe('c1')
    expect(loadChat(Date.now() + 25 * 3600_000)).toBeNull()
    clearChat()
    expect(loadChat()).toBeNull()
  })
  it('sin almacenamiento no falla', () => {
    (globalThis as { localStorage?: unknown }).localStorage = { getItem() { throw new Error('x') }, setItem() { throw new Error('x') }, removeItem() { throw new Error('x') } }
    expect(visitorId()).toMatch(/^[0-9a-f-]{36}$/)
    expect(loadChat()).toBeNull()
    expect(() => saveChat(null, [])).not.toThrow()
  })
})
