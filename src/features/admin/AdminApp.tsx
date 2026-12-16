import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { DatabaseZap, ShieldAlert } from 'lucide-react'
import { Button, Loader } from '@/components/ui'
import { isSupabaseConfigured } from '@/config/env'
import { applyHead } from '@/seo/head'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { ResetPasswordPage } from './auth/ResetPasswordPage'
import { RequirePermission } from './auth/RequirePermission'
import { canEnterPanel } from './auth/roles'
import { AdminLayout } from './AdminLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LeadsPage } from './pages/LeadsPage'
import { ClientsPage, MaintenancePage, ProjectsPage, ServicesAdminPage, TemplatesAdminPage } from './pages/resources'
import { ProjectDetailPage } from './pages/ProjectDetailPage'
import { QuotationsPage } from './pages/QuotationsPage'
import { QuotationEditorPage } from './pages/QuotationEditorPage'
import { QuotationPrintPage } from './pages/QuotationPrintPage'
import { FinancePage } from './pages/FinancePage'
import { SettingsPage } from './pages/SettingsPage'
import { UsersPage } from './pages/UsersPage'
import { ActivityLogPage } from './pages/ActivityLogPage'
import './admin.css'

function Notice({ icon: Icon, title, children }: { icon: typeof ShieldAlert; title: string; children: React.ReactNode }) {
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

const P = RequirePermission

function Gate() {
  const { state, signOut } = useAuth()
  if (state.status === 'loading') return <Loader fullscreen label="Comprobando sesión…" />
  if (state.status === 'error') return <Notice icon={ShieldAlert} title="No se pudo conectar"><p className="adm-muted">{state.message}</p></Notice>
  if (state.status === 'signed-out') return <LoginPage notice={state.notice} />
  if (state.status === 'recovery') return <ResetPasswordPage email={state.session.user.email} />
  if (!canEnterPanel(state.profile?.role)) {
    return (
      <Notice icon={ShieldAlert} title="Sin permisos de administrador">
        <p className="adm-muted">Tu usuario ({state.session.user.email}) no tiene un rol con acceso al panel (<code>superadmin</code> o <code>admin</code>). Un superadministrador debe asignarlo desde Supabase (ver README, «Crear el usuario administrador»).</p>
        <Button variant="outline" onClick={() => void signOut()}>Cerrar sesión</Button>
      </Notice>
    )
  }
  return (
    <Routes>
      <Route path="cotizaciones/:id/imprimir" element={<P perm="cotizaciones.ver"><QuotationPrintPage /></P>} />
      <Route element={<AdminLayout />}>
        <Route index element={<P perm="dashboard.ver"><DashboardPage /></P>} />
        <Route path="solicitudes" element={<P perm="crm.ver"><LeadsPage /></P>} />
        <Route path="clientes" element={<P perm="crm.ver"><ClientsPage /></P>} />
        <Route path="proyectos" element={<P perm="proyectos.ver"><ProjectsPage /></P>} />
        <Route path="proyectos/:id" element={<P perm="proyectos.ver"><ProjectDetailPage /></P>} />
        <Route path="cotizaciones" element={<P perm="cotizaciones.ver"><QuotationsPage /></P>} />
        <Route path="cotizaciones/:id" element={<P perm="cotizaciones.ver"><QuotationEditorPage /></P>} />
        <Route path="finanzas" element={<P perm="finanzas.ver"><FinancePage /></P>} />
        <Route path="mantenimiento" element={<P perm="suscripciones.ver"><MaintenancePage /></P>} />
        <Route path="servicios" element={<P perm="configuracion.ver"><ServicesAdminPage /></P>} />
        <Route path="plantillas" element={<P perm="configuracion.ver"><TemplatesAdminPage /></P>} />
        <Route path="usuarios" element={<P perm="usuarios.ver"><UsersPage /></P>} />
        <Route path="actividad" element={<P perm="auditoria.ver"><ActivityLogPage /></P>} />
        <Route path="configuracion" element={<P perm="configuracion.ver"><SettingsPage /></P>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  )
}

/** Panel privado. Sin credenciales de Supabase muestra cómo configurarlo; no simula datos. */
export default function AdminApp() {
  useEffect(() => { applyHead({ title: 'Panel', description: 'Panel privado', path: '/admin', noindex: true }) }, [])
  if (!isSupabaseConfigured) {
    return (
      <Notice icon={DatabaseZap} title="Backend no configurado">
        <p className="adm-muted">El panel necesita un proyecto de Supabase. Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> (en <code>.env.local</code> o en Vercel), ejecuta <code>supabase/migrations</code> y crea el usuario administrador. Instrucciones en el README.</p>
        <Button to="/" variant="outline">Volver al sitio</Button>
      </Notice>
    )
  }
  return <AuthProvider><Gate /></AuthProvider>
}
