import { useEffect, useState, type ReactNode } from 'react'
import { Link, Route, Routes } from 'react-router'
import { Clock, DatabaseZap, LogOut, MessageCircle, ShieldAlert } from 'lucide-react'
import { Button, Loader } from '@/components/ui'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { isSupabaseConfigured } from '@/config/env'
import { applyHead } from '@/seo/head'
import { waLink } from '@/services/whatsapp'
import { AuthProvider, useAuth } from '@/features/admin/auth/AuthProvider'
import { LoginPage } from '@/features/admin/auth/LoginPage'
import { canEnterPanel } from '@/features/admin/auth/roles'
import { PortalHome } from './PortalHome'
import { PortalProjectPage } from './PortalProjectPage'
import { PortalInvoicePage } from './PortalInvoicePage'
import { PortalNewTicketPage, PortalTicketPage } from './PortalTicketPage'
import { PortalAssistantPage } from './PortalAssistantPage'
import '@/features/admin/admin.css'
import './portal.css'

function Notice({ icon: Icon, title, children }: { icon: typeof ShieldAlert; title: string; children: ReactNode }) {
  return (
    <main className="adm-auth">
      <div className="adm-auth__card">
        <Icon size={32} aria-hidden="true" className="adm-accent" />
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  )
}

/** Cuenta creada que aún no está vinculada a un cliente */
function PendingLink() {
  const { state, signOut, refresh } = useAuth()
  const [checking, setChecking] = useState(false)
  if (state.status !== 'signed-in') return null
  const email = state.session.user.email ?? ''
  const check = async () => { setChecking(true); await refresh(); setChecking(false) }
  return (
    <Notice icon={Clock} title="Estamos activando tu acceso">
      <p className="adm-muted">Tu cuenta ({email}) ya existe. En cuanto la vinculemos a tu empresa verás aquí tus proyectos, cotizaciones y facturas.</p>
      <div className="cluster">
        <Button onClick={() => void check()} loading={checking}>Comprobar de nuevo</Button>
        <Button variant="whatsapp" href={waLink(`Hola, creé mi cuenta en el portal de clientes con el correo ${email}. ¿Me activan el acceso?`, site.whatsapp)} external iconLeft={<MessageCircle size={16} />}>Avisar por WhatsApp</Button>
        <Button variant="ghost" onClick={() => void signOut()}>Cerrar sesión</Button>
      </div>
    </Notice>
  )
}

function PortalLayout({ children }: { children: ReactNode }) {
  const { state, signOut } = useAuth()
  const name = state.status === 'signed-in' ? state.profile?.full_name || state.session.user.email : ''
  return (
    <div className="ptl">
      <a href="#ptl-main" className="skip-link">Saltar al contenido</a>
      <header className="ptl-head">
        <Logo name={site.owner} accent="| Clientes" to="/portal" />
        <div className="cluster">
          <span className="adm-muted ptl-head__user">{name}</span>
          <Button size="sm" variant="ghost" iconLeft={<LogOut size={16} />} onClick={() => void signOut()}>Salir</Button>
        </div>
      </header>
      <main id="ptl-main" className="ptl-main">{children}</main>
      <footer className="ptl-foot adm-muted">
        <span>¿Dudas o cambios? <a href={waLink('Hola, les escribo desde el portal de clientes.', site.whatsapp)} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp</a> · {site.phoneDisplay}</span>
        <Link to="/">{site.name}</Link>
      </footer>
    </div>
  )
}

function Gate() {
  const { state } = useAuth()
  if (state.status === 'loading') return <Loader fullscreen label="Comprobando sesión…" />
  if (state.status === 'error') return <Notice icon={ShieldAlert} title="No se pudo conectar"><p className="adm-muted">{state.message}</p></Notice>
  if (state.status === 'signed-out') return <LoginPage area="portal" notice={state.notice} />
  if (state.status === 'recovery') return <LoginPage area="portal" notice="Abre el enlace del correo para cambiar tu contraseña." />
  const role = state.profile?.role
  if (canEnterPanel(role)) {
    return (
      <Notice icon={ShieldAlert} title="Esta es el área de clientes">
        <p className="adm-muted">Tu cuenta es del equipo. Lo tuyo está en el panel.</p>
        <Button to="/admin">Ir al panel</Button>
      </Notice>
    )
  }
  if (role !== 'cliente') return <PendingLink />
  return (
    <PortalLayout>
      <Routes>
        <Route index element={<PortalHome />} />
        <Route path="proyectos/:id" element={<PortalProjectPage />} />
        <Route path="facturas/:id" element={<PortalInvoicePage />} />
        <Route path="soporte/nuevo" element={<PortalNewTicketPage />} />
        <Route path="soporte/:id" element={<PortalTicketPage />} />
        <Route path="asistente" element={<PortalAssistantPage />} />
        <Route path="*" element={<PortalHome />} />
      </Routes>
    </PortalLayout>
  )
}

/** Portal privado del cliente: solo lo suyo, servido por funciones portal_* de la base */
export default function PortalApp() {
  useEffect(() => { applyHead({ title: 'Portal de clientes', description: 'Área privada de clientes', path: '/portal', noindex: true }) }, [])
  if (!isSupabaseConfigured) {
    return (
      <Notice icon={DatabaseZap} title="Portal no disponible">
        <p className="adm-muted">El portal de clientes todavía no está configurado. Escríbenos por WhatsApp y te ayudamos.</p>
        <Button to="/" variant="outline">Volver al sitio</Button>
      </Notice>
    )
  }
  return <AuthProvider><Gate /></AuthProvider>
}
