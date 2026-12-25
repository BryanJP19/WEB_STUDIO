import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import { ChevronDown, Menu, X } from 'lucide-react'
import type { NavItem } from '@/types'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'
import { MobileMenu } from './MobileMenu'
import './layout.css'

interface NavbarProps {
  brand: { name: string; accent?: string }
  items: NavItem[]
  cta?: { label: string; to: string }
  /** Controles extra junto al botón principal (p. ej. idioma) */
  tools?: ReactNode
}

function Dropdown({ item }: { item: NavItem }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const wrap = useRef<HTMLLIElement>(null)
  // Con ratón ya se abre al pasar por encima: el clic no debe volver a cerrarlo
  const byMouse = useRef(false)
  const { pathname } = useLocation()
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); wrap.current?.querySelector('button')?.focus() } }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])
  return (
    <li ref={wrap} className="nav__dropdown" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false) }}>
      <button type="button" className={cn('nav__link', pathname.startsWith(item.to) && 'is-active')} aria-expanded={open} aria-controls={id} onClick={(e) => setOpen((o) => (byMouse.current && e.detail > 0) || !o)} onPointerEnter={(e) => { byMouse.current = e.pointerType === 'mouse'; if (byMouse.current) setOpen(true) }}>
        {item.label} <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={id} className="nav__panel" hidden={!open}>
        <ul role="list">
          {item.children!.map((c) => (
            <li key={c.to}>
              <NavLink to={c.to} className="nav__panel-link">
                <strong>{c.label}</strong>
                {c.description && <span>{c.description}</span>}
              </NavLink>
            </li>
          ))}
          <li><NavLink to={item.to} className="nav__panel-all">Ver todos los servicios →</NavLink></li>
        </ul>
      </div>
    </li>
  )
}

export function Navbar({ brand, items, cta, tools }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { pathname } = useLocation()
  const menuId = useId()
  const close = useCallback(() => setMenuOpen(false), [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMenuOpen(false) }, [pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={cn('navbar', scrolled && 'navbar--scrolled')}>
      <div className="navbar__inner">
        <Logo name={brand.name} accent={brand.accent} />
        <nav aria-label="Menú principal" className="nav">
          <ul role="list" className="nav__list">
            {items.map((item) =>
              item.children ? <Dropdown key={item.to} item={item} /> : (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.to === '/'} className={({ isActive }) => cn('nav__link', isActive && !item.to.includes('#') && 'is-active')}>{item.label}</NavLink>
                </li>
              ),
            )}
          </ul>
        </nav>
        <div className="navbar__actions">
          {tools}
          {cta && <NavLink to={cta.to} className="btn btn--primary btn--sm navbar__cta">{cta.label}</NavLink>}
          <button type="button" className="icon-btn navbar__burger" aria-expanded={menuOpen} aria-controls={menuId} aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setMenuOpen((o) => !o)}>
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
      <MobileMenu id={menuId} open={menuOpen} items={items} onClose={close} cta={cta} />
    </header>
  )
}
