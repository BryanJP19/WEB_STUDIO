import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Banknote, BriefcaseBusiness, FileText, Inbox, LayoutDashboard, LayoutTemplate, LogOut, Menu, Settings, ShieldCheck, Users, Wrench, X } from 'lucide-react'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { useAuth } from './auth/AuthProvider'

const nav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/solicitudes', label: 'Solicitudes', icon: Inbox },
  { to: '/admin/clientes', label: 'Clientes', icon: Users },
  { to: '/admin/proyectos', label: 'Proyectos', icon: BriefcaseBusiness },
  { to: '/admin/cotizaciones', label: 'Cotizaciones', icon: FileText },
  { to: '/admin/finanzas', label: 'Finanzas', icon: Banknote },
  { to: '/admin/mantenimiento', label: 'Mantenimiento', icon: ShieldCheck },
  { to: '/admin/servicios', label: 'Servicios', icon: Wrench },
  { to: '/admin/plantillas', label: 'Plantillas', icon: LayoutTemplate },
  { to: '/admin/configuracion', label: 'Configuración', icon: Settings },
]

export function AdminLayout() {
  const { state, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const email = state.status === 'signed-in' ? state.session.user.email : ''

  return (
    <div className="adm">
      <a href="#adm-main" className="skip-link">Saltar al contenido</a>
      <aside className={`adm-side no-print${open ? ' is-open' : ''}`} aria-label="Menú del panel">
        <div className="adm-side__head">
          <Logo name={site.owner} accent="| Panel" to="/admin" />
          <button type="button" className="icon-btn adm-side__close" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X size={20} /></button>
        </div>
        <nav>
          <ul>
            {nav.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => `adm-nav${isActive ? ' is-active' : ''}`}>
                  <Icon size={18} aria-hidden="true" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="adm-side__foot">
          <p className="adm-muted" title={email}>{email}</p>
          <button type="button" className="adm-nav" onClick={() => void signOut()}><LogOut size={18} aria-hidden="true" /> Cerrar sesión</button>
        </div>
      </aside>
      {open && <div className="adm-scrim no-print" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="adm-main">
        <header className="adm-top no-print">
          <button type="button" className="icon-btn adm-top__menu" onClick={() => setOpen(true)} aria-label="Abrir menú"><Menu size={22} /></button>
          <a href="/" className="adm-muted">Ver sitio público ↗</a>
        </header>
        <main id="adm-main" className="adm-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
