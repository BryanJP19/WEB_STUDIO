import { CheckCircle2, CircleDashed } from 'lucide-react'
import { ErrorState, Skeleton, useToast } from '@/components/ui'
import { env, isSupabaseConfigured } from '@/config/env'
import { AdminPage } from '../components/AdminPage'
import { RecordForm, toFormValues, type FieldDef } from '../components/RecordForm'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { useAuth } from '../auth/AuthProvider'

const fields: FieldDef[] = [
  { name: 'business_name', label: 'Nombre comercial', required: true },
  { name: 'owner_name', label: 'Responsable' },
  { name: 'whatsapp', label: 'WhatsApp (con código de país)', type: 'tel', hint: 'Ej.: 18094050662' },
  { name: 'email', label: 'Correo', type: 'email' },
  { name: 'address', label: 'Dirección o ciudad', full: true },
  { name: 'quote_validity_days', label: 'Vigencia de cotizaciones (días)', type: 'number', min: 1, max: 120, required: true },
  { name: 'currency', label: 'Moneda', type: 'select', options: ['DOP'], required: true },
  { name: 'itbis_rate', label: 'ITBIS por defecto (%)', type: 'number', min: 0, max: 100, required: true, hint: 'Se copia en cada cotización y factura nueva' },
  { name: 'deposit_percent', label: 'Anticipo por defecto (%)', type: 'number', min: 0, max: 100, required: true },
  { name: 'max_discount_percent', label: 'Descuento máximo sin autorización (%)', type: 'number', min: 0, max: 100, required: true, hint: 'Por encima, la cotización necesita que la autorice alguien con permiso de aprobar' },
  { name: 'invoice_due_days', label: 'Plazo de pago de facturas (días)', type: 'number', min: 0, max: 120, required: true, hint: 'Fecha de vencimiento = fecha de la factura + este plazo' },
  { name: 'quote_terms', label: 'Términos por defecto de las cotizaciones', type: 'textarea' },
  { name: 'invoice_terms', label: 'Términos por defecto de las facturas', type: 'textarea', hint: 'Si lo dejas vacío, se usan los de las cotizaciones' },
  { name: 'payment_info', label: 'Datos de pago (aparecen en el PDF)', type: 'textarea', hint: 'Banco, tipo y número de cuenta, titular. No pongas contraseñas.' },
]

/** Estado real de las integraciones: solo se marcan como conectadas si hay configuración */
const integrations = [
  { name: 'Supabase (base de datos y acceso)', ok: isSupabaseConfigured, how: 'VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY' },
  { name: 'Google Analytics 4', ok: Boolean(env.gaMeasurementId), how: 'VITE_GA_MEASUREMENT_ID' },
  { name: 'Google Search Console', ok: Boolean(env.gscVerification), how: 'VITE_GSC_VERIFICATION o verificación DNS' },
  { name: 'Vercel Analytics', ok: true, how: 'Activo en el código; habilítalo en el panel de Vercel' },
  { name: 'WhatsApp (enlaces wa.me)', ok: true, how: 'Número en src/config/site.ts' },
  { name: 'WhatsApp Business API', ok: false, how: 'Requiere cuenta Meta Business; ver docs/INTEGRACIONES.md' },
  { name: 'Correo transaccional', ok: false, how: 'Resend/Brevo vía n8n o Edge Function; ver docs' },
  { name: 'Google Calendar', ok: false, how: 'Vía n8n; ver docs/INTEGRACIONES.md' },
  { name: 'n8n (automatizaciones)', ok: false, how: 'Webhook de base de datos sobre la tabla leads' },
  { name: 'Supabase Storage', ok: false, how: 'Crear bucket privado; ver docs' },
]

export function SettingsPage() {
  const toast = useToast()
  const { state } = useAuth()
  const s = useQuery<Record<string, unknown>>((sb) => sb.from('settings').select('*').eq('id', 1).maybeSingle(), [])

  const save = async (v: Record<string, string | boolean>) => {
    try {
      const saved = await mutate<unknown[]>((sb) => sb.from('settings').upsert({ id: 1, ...cleanValues(v, ['quote_validity_days', 'itbis_rate', 'deposit_percent', 'max_discount_percent', 'invoice_due_days']) }).select('id'))
      if (!saved?.length) throw new Error('No se guardó: tu usuario no tiene permiso para cambiar la configuración.')
      toast.show('Configuración guardada', 'success'); s.reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <AdminPage title="Configuración" description="Datos del negocio, impuestos y reglas de las cotizaciones, y estado de integraciones.">
      <div className="adm-grid-2">
        <section className="adm-panel" aria-labelledby="s-negocio">
          <h2 id="s-negocio">Negocio</h2>
          {s.error ? <ErrorState message={s.error} onRetry={s.reload} /> : s.loading && !s.data ? <Skeleton lines={6} /> : (
            <RecordForm key={String(s.data?.updated_at ?? 'new')} fields={fields} initial={toFormValues(fields, s.data, { currency: 'DOP', quote_validity_days: 15, itbis_rate: 18, deposit_percent: 50, max_discount_percent: 10, invoice_due_days: 15 })} onSubmit={save} onCancel={s.reload} />
          )}
        </section>
        <div className="stack">
          <section className="adm-panel" aria-labelledby="s-int">
            <h2 id="s-int">Integraciones</h2>
            <ul className="adm-list">
              {integrations.map((i) => (
                <li key={i.name}>
                  <span>{i.ok ? <CheckCircle2 size={16} className="adm-pos" aria-hidden="true" /> : <CircleDashed size={16} className="adm-muted" aria-hidden="true" />} {i.name}<br /><small className="adm-muted">{i.how}</small></span>
                  <small className={i.ok ? 'adm-pos' : 'adm-muted'}>{i.ok ? 'Configurado' : 'No conectado'}</small>
                </li>
              ))}
            </ul>
          </section>
          <section className="adm-panel" aria-labelledby="s-cuenta">
            <h2 id="s-cuenta">Tu cuenta</h2>
            {state.status === 'signed-in' && <p>{state.session.user.email} · rol <strong>{state.profile?.role}</strong></p>}
            <p className="adm-muted">Para cambiar la contraseña usa «¿Olvidaste tu contraseña?» en el acceso. Las personas nuevas se registran en «Solicitar acceso» y entran sin permisos hasta que les asignes un rol en Usuarios.</p>
          </section>
        </div>
      </div>
    </AdminPage>
  )
}
