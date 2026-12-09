import { useId, useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { cn } from '@/utils/cn'
import './ui.css'

export interface AccordionItem { id: string; title: ReactNode; content: ReactNode }

/**
 * Acordeón accesible. El contenido cerrado usa `hidden`, así sigue en el HTML
 * prerenderizado (Google lo lee) pero no se muestra.
 */
export function Accordion({ items, defaultOpen = [], multiple = false, headingLevel = 3 }: { items: AccordionItem[]; defaultOpen?: string[]; multiple?: boolean; headingLevel?: 2 | 3 | 4 }) {
  const [open, setOpen] = useState<string[]>(defaultOpen)
  const base = useId()
  const H = `h${headingLevel}` as 'h3'
  const toggle = (id: string) =>
    setOpen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : multiple ? [...cur, id] : [id]))
  return (
    <div className="accordion">
      {items.map((it) => {
        const isOpen = open.includes(it.id)
        const btn = `${base}-${it.id}-btn`, panel = `${base}-${it.id}-panel`
        return (
          <div key={it.id} className={cn('accordion__item', isOpen && 'is-open')}>
            <H className="accordion__heading">
              <button id={btn} type="button" className="accordion__trigger" aria-expanded={isOpen} aria-controls={panel} onClick={() => toggle(it.id)}>
                <span>{it.title}</span>
                <Plus className="accordion__icon" size={20} aria-hidden="true" />
              </button>
            </H>
            <div id={panel} role="region" aria-labelledby={btn} className="accordion__panel" hidden={!isOpen}>
              {it.content}
            </div>
          </div>
        )
      })}
    </div>
  )
}
