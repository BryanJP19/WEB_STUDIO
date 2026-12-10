import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router'
import type { NavItem } from '@/types'
import './layout.css'

interface MobileMenuProps {
  id: string
  open: boolean
  items: NavItem[]
  onClose: () => void
  cta?: { label: string; to: string }
}

/** Menú móvil a pantalla completa: Escape cierra, foco atrapado y scroll bloqueado. */
export function MobileMenu({ id, open, items, onClose, cta }: MobileMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('menu-open')
    ref.current?.querySelector<HTMLElement>('a')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !ref.current) return
      const els = Array.from(ref.current.querySelectorAll<HTMLElement>('a, button'))
      const first = els[0], last = els[els.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; document.body.classList.remove('menu-open') }
  }, [open, onClose])

  return (
    <div id={id} ref={ref} className="mobile-menu" hidden={!open}>
      <nav aria-label="Menú principal móvil">
        <ul role="list" className="mobile-menu__list">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} onClick={onClose} end={item.to === '/'}
                className={({ isActive }) => (isActive && !item.to.includes('#') ? 'mobile-menu__link active' : 'mobile-menu__link')}>{item.label}</NavLink>
              {item.children && (
                <ul role="list" className="mobile-menu__sub">
                  {item.children.map((c) => (
                    <li key={c.to}><NavLink to={c.to} onClick={onClose}>{c.label}</NavLink></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        {cta && <NavLink to={cta.to} onClick={onClose} className="btn btn--primary btn--lg btn--block">{cta.label}</NavLink>}
      </nav>
    </div>
  )
}
