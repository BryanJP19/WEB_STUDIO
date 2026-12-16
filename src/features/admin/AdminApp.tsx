import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { DatabaseZap, ShieldAlert } from 'lucide-react'
import { Button, Loader } from '@/components/ui'
import { isSupabaseConfigured } from '@/config/env'
import { applyHead } from '@/seo/head'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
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

function Gate() {
  const { state, signOut } = useAuth()
  if (state.status === 'loading') return <Loader fullscreen label="Comprobando sesión…" />
  if (state.status === 'error') return <Notice icon={ShieldAlert} title="No se pudo conectar"><p className="adm-muted">{state.message}</p></Notice>
  if (state.status === 'signed-out') return <LoginPage />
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
      <Route path="cotizaciones/:id/imprimir" element={<QuotationPrintPage />} />
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="solicitudes" element={<LeadsPage />} />
        <Route path="clientes" element={<ClientsPage />} />
        <Route path="proyectos" element={<ProjectsPage />} />
        <Route path="proyectos/:id" element={<ProjectDetailPage />} />
        <Route path="cotizaciones" element={<QuotationsPage />} />
        <Route path="cotizaciones/:id" element={<QuotationEditorPage />} />
        <Route path="finanzas" element={<FinancePage />} />
        <Route path="mantenimiento" element={<MaintenancePage />} />
        <Route path="servicios" element={<ServicesAdminPage />} />
        <Route path="plantillas" element={<TemplatesAdminPage />} />
        <Route path="configuracion" element={<SettingsPage />} />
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
