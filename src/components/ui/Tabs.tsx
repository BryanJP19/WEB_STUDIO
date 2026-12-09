import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/utils/cn'
import './ui.css'

export interface TabItem { id: string; label: ReactNode; content: ReactNode }

/** Pestañas accesibles (flechas, Inicio, Fin). Controladas o no controladas. */
export function Tabs({ items, value, onChange, label }: { items: TabItem[]; value?: string; onChange?: (id: string) => void; label: string }) {
  const [inner, setInner] = useState(items[0]?.id ?? '')
  const active = value ?? inner
  const base = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const select = (id: string) => { setInner(id); onChange?.(id) }
  const onKey = (e: KeyboardEvent, i: number) => {
    const last = items.length - 1
    const next = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1) : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1
    if (next < 0) return
    e.preventDefault()
    select(items[next]!.id)
    refs.current[next]?.focus()
  }
  return (
    <div className="tabs">
      <div role="tablist" aria-label={label} className="tabs__list">
        {items.map((t, i) => (
          <button key={t.id} ref={(el) => { refs.current[i] = el }} role="tab" type="button" id={`${base}-${t.id}-tab`} aria-controls={`${base}-${t.id}-panel`}
            aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1} className={cn('tabs__tab', active === t.id && 'is-active')}
            onClick={() => select(t.id)} onKeyDown={(e) => onKey(e, i)}>
            {t.label}
          </button>
        ))}
      </div>
      {items.map((t) => (
        <div key={t.id} role="tabpanel" id={`${base}-${t.id}-panel`} aria-labelledby={`${base}-${t.id}-tab`} hidden={active !== t.id} className="tabs__panel" tabIndex={0}>
          {t.content}
        </div>
      ))}
    </div>
  )
}
