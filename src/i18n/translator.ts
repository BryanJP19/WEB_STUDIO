import type { Dictionary } from './language'

/**
 * Traduce el texto ya dibujado en la página con un diccionario «español → otro idioma».
 *
 * Los componentes siguen escritos en español. Aquí solo se cambia el valor de cada nodo de
 * texto, sin crear ni mover elementos, para que React pueda seguir actualizándolos. Lo que
 * no esté en el diccionario se queda en español.
 */
const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'] as const
const SKIP = '[data-i18n-skip], script, style, textarea'
const NUMBER = /\d(?:[\d.,]*\d)?/g

/** Clave del diccionario: sin espacios sobrantes y con cada número como «#» */
export const toKey = (text: string) => text.trim().replace(/\s+/g, ' ').replace(NUMBER, '#')

export function translate(text: string, dict: Dictionary): string {
  const clean = text.trim()
  if (!clean) return text
  let found = dict[toKey(clean)]
  if (found === undefined && clean.includes(', ')) {
    // Listas unidas con comas, p. ej. las funciones por evaluar del cotizador
    const parts = clean.split(', ').map((p) => dict[toKey(p)])
    if (parts.every((p) => p !== undefined)) found = parts.join(', ')
  }
  if (found === undefined) return text
  const numbers = clean.match(NUMBER) ?? []
  let i = 0
  const out = found.replace(/#/g, () => numbers[i++] ?? '')
  return text.slice(0, text.indexOf(clean)) + out + text.slice(text.indexOf(clean) + clean.length)
}

interface Entry { source: string; output: string }

export function createTranslator() {
  const texts = new WeakMap<Text, Entry>()
  const attrs = new WeakMap<Element, Partial<Record<string, Entry>>>()
  let dict: Dictionary | null = null

  /** Texto a mostrar; si el valor actual no es el que pusimos, React lo cambió y es el nuevo original */
  const next = (current: string, prev: Entry | undefined): Entry => {
    const source = prev && prev.output === current ? prev.source : current
    return { source, output: dict ? translate(source, dict) : source }
  }
  const doText = (node: Text) => {
    const entry = next(node.data, texts.get(node))
    texts.set(node, entry)
    if (node.data !== entry.output) node.data = entry.output
  }
  const doAttrs = (el: Element) => {
    for (const name of ATTRS) {
      const value = el.getAttribute(name)
      if (value === null) continue
      const saved = attrs.get(el) ?? {}
      const entry = next(value, saved[name])
      attrs.set(el, { ...saved, [name]: entry })
      if (value !== entry.output) el.setAttribute(name, entry.output)
    }
  }
  const walk = (node: Node) => {
    if (node instanceof Text) { if (!node.parentElement?.closest(SKIP)) doText(node); return }
    if (!(node instanceof Element) || node.closest('[data-i18n-skip], script, style')) return
    doAttrs(node)
    node.childNodes.forEach(walk)
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(walk)
      else if (r.type === 'attributes') { if (!(r.target as Element).closest('[data-i18n-skip]')) doAttrs(r.target as Element) }
      else walk(r.target)
    }
  })

  return {
    /** Aplica un diccionario a los nodos indicados y a todo lo que aparezca después; null = español */
    apply(roots: Node[], next: Dictionary | null) {
      observer.disconnect()
      dict = next
      roots.forEach(walk)
      if (next) roots.forEach((r) => observer.observe(r, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] }))
    },
    stop: () => observer.disconnect(),
  }
}
