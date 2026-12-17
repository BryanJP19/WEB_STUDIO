import { useState } from 'react'
import { Badge, Button, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/components/ui'
import { formatDate } from '@/utils/format'
import { AdminPage } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'
import { useAuth } from '../auth/AuthProvider'
import { canChangeRole, isPendingRole, roleLabels, type RoleCode } from '../auth/roles'

interface UserRow { id: string; email: string; full_name: string | null; role: RoleCode; created_at: string; last_sign_in_at: string | null }
interface Role { code: RoleCode; name: string; description: string | null; is_internal: boolean }
interface Pending { user: UserRow; next: RoleCode }

const dateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }) : 'Nunca')

/** Usuarios del sistema y su rol. Crear usuarios se hace en Supabase (necesita la clave secreta). */
export function UsersPage() {
  const toast = useToast()
  const { state, can } = useAuth()
  const me = state.status === 'signed-in' ? { id: state.session.user.id, role: state.profile?.role ?? 'viewer', canAdminister: can('usuarios.administrar') } : null
  const users = useQuery<UserRow[]>((sb) => sb.rpc('admin_list_users'), [])
  const roles = useQuery<Role[]>((sb) => sb.from('roles').select('code, name, description, is_internal').order('sort_order'), [])
  const [pending, setPending] = useState<Pending | null>(null)
  const [saving, setSaving] = useState(false)

  const confirm = async () => {
    if (!pending) return
    setSaving(true)
    try {
      await mutate((sb) => sb.from('profiles').update({ role: pending.next }).eq('id', pending.user.id))
      toast.show(`Rol de ${pending.user.email} cambiado a ${roleLabels[pending.next]}`, 'success')
      setPending(null)
      users.reload()
    } catch (e) {
      toast.show((e as Error).message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const roleName = (code: string) => roles.data?.find((r) => r.code === code)?.name ?? roleLabels[code as RoleCode] ?? code
  // Pendientes primero (los más recientes arriba); el resto por fecha de alta
  const rows = [...(users.data ?? [])].sort((a, b) =>
    Number(isPendingRole(b.role)) - Number(isPendingRole(a.role)) || (isPendingRole(a.role) ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at)))
  const pendingCount = rows.filter((u) => isPendingRole(u.role)).length

  return (
    <AdminPage title="Usuarios" description="Quién tiene acceso al sistema y con qué rol.">
      <aside className="adm-note">
        <p><strong>Cómo entra alguien nuevo:</strong> se registra en <code>/admin</code> → «Solicitar acceso» (o lo creas tú en Supabase → Authentication → Users). La cuenta queda <strong>pendiente de aprobación</strong> y no ve ningún dato hasta que le asignes un rol aquí.</p>
        <p className="adm-muted">Entran al panel <strong>Superadministrador</strong>, <strong>Administrador</strong>, <strong>Comercial</strong>, <strong>Finanzas</strong> y <strong>Desarrollador</strong>; soporte se activará con su módulo. Las cuentas de <strong>clientes</strong> se activan desde la ficha del cliente («Portal del cliente») y entran a <code>/portal</code>. Solo un superadministrador asigna o retira roles de administración, y nadie puede cambiar su propio rol.</p>
      </aside>

      {pendingCount > 0 && (
        <p className="adm-pending" role="status">
          <strong>{pendingCount}</strong> {pendingCount === 1 ? 'cuenta espera tu aprobación' : 'cuentas esperan tu aprobación'}. Asigna un rol en la columna «Rol» para {pendingCount === 1 ? 'darle' : 'darles'} acceso; si no conoces a la persona, déjala pendiente.
        </p>
      )}

      {users.error ? <ErrorState message={users.error} onRetry={users.reload} /> : !users.data ? <Skeleton height={44} lines={4} /> : users.data.length === 0 ? (
        <EmptyState title="Sin usuarios" />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Usuario</th><th scope="col">Rol</th><th scope="col">Último acceso</th><th scope="col">Alta</th></tr></thead>
            <tbody>
              {rows.map((u) => {
                // «Cliente» se asigna desde la ficha del cliente (vincula la cuenta a su empresa)
                const options = (roles.data ?? []).filter((r) => r.code === u.role || (r.code !== 'cliente' && me && canChangeRole(me, u, r.code)))
                const editable = options.length > 1
                return (
                  <tr key={u.id} className={isPendingRole(u.role) ? 'is-pending' : undefined}>
                    <td data-label="Usuario">
                      <strong>{u.email}</strong>{u.id === me?.id && <small className="adm-muted"> (tú)</small>}
                      {isPendingRole(u.role) && <> <Badge tone="warning">Pendiente</Badge></>}
                      {u.full_name && u.full_name !== u.email && <><br /><small className="adm-muted">{u.full_name}</small></>}
                    </td>
                    <td data-label="Rol">
                      {editable ? (
                        <label className="adm-inline-select">
                          <span className="sr-only">Rol de {u.email}</span>
                          <select value={u.role} onChange={(e) => setPending({ user: u, next: e.target.value as RoleCode })}>
                            {options.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                          </select>
                        </label>
                      ) : roleName(u.role)}
                    </td>
                    <td data-label="Último acceso">{dateTime(u.last_sign_in_at)}</td>
                    <td data-label="Alta">{formatDate(u.created_at.slice(0, 10))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {roles.data && (
        <section className="adm-panel" aria-labelledby="u-roles">
          <h2 id="u-roles">Roles</h2>
          <dl className="adm-deflist">
            {roles.data.filter((r) => r.code !== 'staff').map((r) => (
              <div key={r.code}><dt>{r.name}</dt><dd className="adm-muted">{r.description}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <Modal
        open={!!pending}
        onClose={() => !saving && setPending(null)}
        title="Cambiar rol"
        size="sm"
        footer={<>
          <Button variant="ghost" onClick={() => setPending(null)} disabled={saving}>Cancelar</Button>
          <Button onClick={() => void confirm()} loading={saving}>Cambiar a {pending ? roleLabels[pending.next] : ''}</Button>
        </>}
      >
        {pending && (
          <p>
            <strong>{pending.user.email}</strong> pasará de <strong>{roleName(pending.user.role)}</strong> a <strong>{roleName(pending.next)}</strong>.
            {' '}El cambio queda registrado en Actividad y se aplica en su próximo inicio de sesión o recarga.
          </p>
        )}
      </Modal>
    </AdminPage>
  )
}
