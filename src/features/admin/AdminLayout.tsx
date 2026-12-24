import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Banknote, BellRing, BriefcaseBusiness, FileText, Filter, History, Inbox, LayoutDashboard, LayoutTemplate, LifeBuoy, ListChecks, LogOut, Menu, MessageCircle, Sparkles, Bot, Receipt, Settings, ShieldCheck, UserCog, Users, Wrench, X } from 'lucide-react'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { useAuth } from './auth/AuthProvider'
import { roleLabels } from './auth/roles'

/** Cada entrada se muestra solo si el usuario tiene su permiso de lectura */
const nav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, perm: 'dashboard.ver' },
  { to: '/admin/solicitudes', label: 'Solicitudes', icon: Inbox, perm: 'crm.ver' },
  { to: '/admin/clientes', label: 'Clientes', icon: Users, perm: 'crm.ver' },
  { to: '/admin/embudo', label: 'Embudo', icon: Filter, perm: 'crm.ver' },
  { to: '/admin/seguimientos', label: 'Seguimientos', icon: BellRing, perm: 'crm.ver' },
  { to: '/admin/proyectos', label: 'Proyectos', icon: BriefcaseBusiness, perm: 'proyectos.ver' },
  { to: '/admin/tareas', label: 'Tareas', icon: ListChecks, perm: 'tareas.ver' },
  { to: '/admin/cotizaciones', label: 'Cotizaciones', icon: FileText, perm: 'cotizaciones.ver' },
  { to: '/admin/facturas', label: 'Facturas', icon: Receipt, perm: 'facturacion.ver' },
  { to: '/admin/finanzas', label: 'Finanzas', icon: Banknote, perm: 'finanzas.ver' },
  { to: '/admin/whatsapp', label: 'WhatsApp', icon: MessageCircle, perm: 'whatsapp.ver' },
  { to: '/admin/asistente', label: 'Asistente IA', icon: Sparkles, perm: 'ia.ver' },
  { to: '/admin/ia', label: 'Centro de IA', icon: Bot, perm: 'ia.administrar' },
  { to: '/admin/soporte', label: 'Soporte', icon: LifeBuoy, perm: 'soporte.ver' },
  { to: '/admin/mantenimiento', label: 'Mantenimiento', icon: ShieldCheck, perm: 'suscripciones.ver' },
  { to: '/admin/servicios', label: 'Catálogo', icon: Wrench, perm: 'configuracion.ver' },
  { to: '/admin/plantillas', label: 'Plantillas', icon: LayoutTemplate, perm: 'configuracion.ver' },
  { to: '/admin/usuarios', label: 'Usuarios', icon: UserCog, perm: 'usuarios.ver' },
  { to: '/admin/actividad', label: 'Actividad', icon: History, perm: 'auditoria.ver' },
  { to: '/admin/configuracion', label: 'Configuración', icon: Settings, perm: 'configuracion.ver' },
]

export function AdminLayout() {
  const { state, signOut, can } = useAuth()
  const [open, setOpen] = useState(false)
  const email = state.status === 'signed-in' ? state.session.user.email : ''
  const role = state.status === 'signed-in' ? state.profile?.role : undefined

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
            {nav.filter((n) => can(n.perm)).map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => `adm-nav${isActive ? ' is-active' : ''}`}>
                  <Icon size={18} aria-hidden="true" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="adm-side__foot">
          <p className="adm-muted" title={email}>{email}{role && <><br /><small>{roleLabels[role] ?? role}</small></>}</p>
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
