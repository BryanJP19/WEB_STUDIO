import { useState } from 'react'
import { Copy, KeyRound, MessageCircle, UserMinus } from 'lucide-react'
import { Button, Select, useToast } from '@/components/ui'
import { waLink } from '@/services/whatsapp'
import { mutate, useQuery } from '../lib/data'
import { useAuth } from '../auth/AuthProvider'

interface PortalUser { id: string; full_name: string | null; email: string; last_sign_in_at: string | null }
interface Account { id: string; email: string; full_name: string | null; role: string }

const toWa = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `1${d}` : d }

/**
 * Acceso del cliente a su portal. El cliente crea su cuenta en /portal; aquí se vincula
 * (solo cuentas pendientes o de cliente: nunca alguien del equipo). La base lo valida.
 */
export function PortalAccess({ clientId, clientName, phone, email }: { clientId: string; clientName: string; phone: string | null; email: string | null }) {
  const toast = useToast()
  const { can } = useAuth()
  const admin = can('usuarios.administrar')
  const users = useQuery<PortalUser[]>((sb) => sb.rpc('client_portal_users', { p_client: clientId }), [clientId])
  const accounts = useQuery<Account[]>((sb) => (admin ? sb.rpc('admin_list_users') : Promise.resolve({ data: [], error: null })), [admin])
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const pending = (accounts.data ?? []).filter((a) => a.role === 'viewer')
  // Sugerencia: la cuenta pendiente con el mismo correo que el cliente
  const match = email ? pending.find((a) => a.email.toLowerCase() === email.toLowerCase()) : undefined
  const portalUrl = `${window.location.origin}/portal`
  const invite = `Hola ${clientName.split(' ')[0]}, ya puedes ver tus proyectos, cotizaciones y facturas en nuestro portal de clientes: ${portalUrl}\nCrea tu cuenta con ${email ? `tu correo (${email})` : 'tu correo'} y avísanos para activarla.`

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try { await fn() } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(null) }
  }
  const link = (userId: string) => run('link', async () => {
    await mutate((sb) => sb.rpc('link_client_user', { p_user: userId, p_client: clientId }))
    toast.show('Acceso al portal activado', 'success'); setPick(''); users.reload(); accounts.reload()
  })
  const unlink = (u: PortalUser) => run(u.id, async () => {
    await mutate((sb) => sb.rpc('unlink_client_user', { p_user: u.id }))
    toast.show('Acceso al portal retirado', 'success'); users.reload(); accounts.reload()
  })

  return (
    <section className="adm-panel" aria-labelledby="c-portal">
      <h2 id="c-portal"><KeyRound size={18} aria-hidden="true" /> Portal del cliente</h2>
      <p className="adm-muted">En el portal el cliente ve el avance de sus proyectos, responde cotizaciones y consulta sus facturas y saldo. Nunca ve notas internas, costos ni datos de otros clientes.</p>
      {users.error ? <p className="adm-alert">{users.error}</p> : (users.data ?? []).length === 0 ? <p className="adm-muted">Nadie de este cliente tiene acceso todavía.</p> : (
        <ul className="adm-list">
          {(users.data ?? []).map((u) => (
            <li key={u.id}>
              <span>{u.full_name || u.email}<br /><small className="adm-muted">{u.email} · {u.last_sign_in_at ? `último acceso ${new Date(u.last_sign_in_at).toLocaleDateString('es-DO', { dateStyle: 'medium' })}` : 'aún no ha entrado'}</small></span>
              {admin && <Button size="sm" variant="ghost" iconLeft={<UserMinus size={16} />} loading={busy === u.id} onClick={() => void unlink(u)}>Quitar acceso</Button>}
            </li>
          ))}
        </ul>
      )}
      {admin && (
        <>
          {match && !(users.data ?? []).some((u) => u.id === match.id) && (
            <div className="adm-note" role="status">
              <p><strong>{match.email}</strong> creó una cuenta con el correo de este cliente.</p>
              <Button size="sm" loading={busy === 'link'} onClick={() => void link(match.id)}>Darle acceso</Button>
            </div>
          )}
          <div className="adm-inline-form">
            <Select label="Vincular una cuenta pendiente" placeholder={pending.length ? 'Elige la cuenta' : 'No hay cuentas pendientes'} disabled={!pending.length}
              options={pending.map((a) => ({ value: a.id, label: `${a.email}${a.full_name ? ` · ${a.full_name}` : ''}` }))} value={pick} onChange={(e) => setPick(e.target.value)}
              hint="El cliente primero crea su cuenta en /portal. Solo aparecen cuentas sin rol." />
            <Button onClick={() => void link(pick)} disabled={!pick} loading={busy === 'link'}>Dar acceso</Button>
          </div>
        </>
      )}
      <div className="cluster">
        {phone && <Button size="sm" variant="whatsapp" href={waLink(invite, toWa(phone))} external iconLeft={<MessageCircle size={16} />}>Invitar por WhatsApp</Button>}
        <Button size="sm" variant="outline" iconLeft={<Copy size={16} />} onClick={() => void navigator.clipboard.writeText(portalUrl).then(() => toast.show('Enlace copiado', 'success'))}>Copiar enlace del portal</Button>
      </div>
    </section>
  )
}
