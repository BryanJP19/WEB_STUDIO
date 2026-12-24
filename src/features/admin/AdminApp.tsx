import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { Clock, DatabaseZap, ShieldAlert } from 'lucide-react'
import { Button, Loader } from '@/components/ui'
import { isSupabaseConfigured } from '@/config/env'
import { applyHead } from '@/seo/head'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { ResetPasswordPage } from './auth/ResetPasswordPage'
import { RequirePermission } from './auth/RequirePermission'
import { canEnterPanel, isPendingRole, roleLabels } from './auth/roles'
import { AdminLayout } from './AdminLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LeadsPage } from './pages/LeadsPage'
import { ClientsPage, ServicesAdminPage, TemplatesAdminPage } from './pages/resources'
import { MaintenancePage } from './pages/MaintenancePage'
import { SupportPage } from './pages/SupportPage'
import { TicketPage } from './pages/TicketPage'
import { WhatsAppPage } from './pages/WhatsAppPage'
import { WhatsAppChatPage } from './pages/WhatsAppChatPage'
import { AssistantPage } from './pages/AssistantPage'
import { AiControlPage } from './pages/AiControlPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { TasksPage } from './pages/TasksPage'
import { ProjectDetailPage } from './pages/ProjectDetailPage'
import { QuotationsPage } from './pages/QuotationsPage'
import { QuotationEditorPage } from './pages/QuotationEditorPage'
import { QuotationPrintPage } from './pages/QuotationPrintPage'
import { FinancePage } from './pages/FinancePage'
import { InvoicesPage } from './pages/InvoicesPage'
import { InvoiceEditorPage } from './pages/InvoiceEditorPage'
import { InvoicePrintPage } from './pages/InvoicePrintPage'
import { SettingsPage } from './pages/SettingsPage'
import { UsersPage } from './pages/UsersPage'
import { PipelinePage } from './pages/PipelinePage'
import { ClientDetailPage } from './pages/ClientDetailPage'
import { FollowUpsPage } from './pages/FollowUpsPage'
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

/** Cuenta creada pero sin rol con acceso al panel: espera la aprobación del administrador */
function PendingAccess() {
  const { state, signOut, refresh } = useAuth()
  const [checking, setChecking] = useState(false)
  if (state.status !== 'signed-in') return null
  const role = state.profile?.role
  const pending = isPendingRole(role)
  const check = async () => { setChecking(true); await refresh(); setChecking(false) }
  return (
    <Notice icon={pending ? Clock : ShieldAlert} title={pending ? 'Tu cuenta está pendiente de aprobación' : 'Tu rol aún no tiene acceso al panel'}>
      {pending ? (
        <p className="adm-muted">Ya tienes cuenta ({state.session.user.email}), pero todavía no puedes ver nada. El administrador debe asignarte un rol. Cuando lo haga, pulsa «Comprobar de nuevo».</p>
      ) : (
        <p className="adm-muted">Tu rol es <strong>{role ? roleLabels[role] ?? role : 'desconocido'}</strong>. Las secciones de este rol se habilitarán en las próximas versiones del panel; mientras tanto, solo administradores pueden entrar.</p>
      )}
      <div className="cluster">
        <Button onClick={() => void check()} loading={checking}>Comprobar de nuevo</Button>
        <Button variant="outline" onClick={() => void signOut()}>Cerrar sesión</Button>
      </div>
    </Notice>
  )
}

function Gate() {
  const { state } = useAuth()
  if (state.status === 'loading') return <Loader fullscreen label="Comprobando sesión…" />
  if (state.status === 'error') return <Notice icon={ShieldAlert} title="No se pudo conectar"><p className="adm-muted">{state.message}</p></Notice>
  if (state.status === 'signed-out') return <LoginPage notice={state.notice} />
  if (state.status === 'recovery') return <ResetPasswordPage email={state.session.user.email} />
  // Las cuentas de cliente usan su portal, no el panel del equipo
  if (state.profile?.role === 'cliente') return <Navigate to="/portal" replace />
  if (!canEnterPanel(state.profile?.role)) return <PendingAccess />
  return (
    <Routes>
      <Route path="cotizaciones/:id/imprimir" element={<P perm="cotizaciones.ver"><QuotationPrintPage /></P>} />
      <Route path="facturas/:id/imprimir" element={<P perm="facturacion.ver"><InvoicePrintPage /></P>} />
      <Route element={<AdminLayout />}>
        <Route index element={<P perm="dashboard.ver"><DashboardPage /></P>} />
        <Route path="solicitudes" element={<P perm="crm.ver"><LeadsPage /></P>} />
        <Route path="clientes" element={<P perm="crm.ver"><ClientsPage /></P>} />
        <Route path="clientes/:id" element={<P perm="crm.ver"><ClientDetailPage /></P>} />
        <Route path="embudo" element={<P perm="crm.ver"><PipelinePage /></P>} />
        <Route path="seguimientos" element={<P perm="crm.ver"><FollowUpsPage /></P>} />
        <Route path="proyectos" element={<P perm="proyectos.ver"><ProjectsPage /></P>} />
        <Route path="tareas" element={<P perm="tareas.ver"><TasksPage /></P>} />
        <Route path="proyectos/:id" element={<P perm="proyectos.ver"><ProjectDetailPage /></P>} />
        <Route path="cotizaciones" element={<P perm="cotizaciones.ver"><QuotationsPage /></P>} />
        <Route path="cotizaciones/:id" element={<P perm="cotizaciones.ver"><QuotationEditorPage /></P>} />
        <Route path="facturas" element={<P perm="facturacion.ver"><InvoicesPage /></P>} />
        <Route path="facturas/:id" element={<P perm="facturacion.ver"><InvoiceEditorPage /></P>} />
        <Route path="finanzas" element={<P perm="finanzas.ver"><FinancePage /></P>} />
        <Route path="asistente" element={<P perm="ia.ver"><AssistantPage /></P>} />
        <Route path="ia" element={<P perm="ia.administrar"><AiControlPage /></P>} />
        <Route path="whatsapp" element={<P perm="whatsapp.ver"><WhatsAppPage /></P>} />
        <Route path="whatsapp/:id" element={<P perm="whatsapp.ver"><WhatsAppChatPage /></P>} />
        <Route path="soporte" element={<P perm="soporte.ver"><SupportPage /></P>} />
        <Route path="soporte/:id" element={<P perm="soporte.ver"><TicketPage /></P>} />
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
