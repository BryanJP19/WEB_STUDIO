import { useState } from 'react'
import { EmptyState, ErrorState, Input, Pagination, Select, Skeleton } from '@/components/ui'
import { AdminPage } from '../components/AdminPage'
import { useQuery } from '../lib/data'
import { useAuth } from '../auth/AuthProvider'
import { activityActions, activityEntities, describeChanges, type ActivityLog } from '../lib/activity'

const PAGE_SIZE = 50

/** Bitácora de cambios: quién cambió qué y cuándo. Solo lectura. */
export function ActivityLogPage() {
  const { can } = useAuth()
  const [entity, setEntity] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  const logs = useQuery<{ rows: ActivityLog[]; count: number }>((sb) => {
    let q = sb.from('activity_logs').select('*', { count: 'exact' }).order('occurred_at', { ascending: false })
    if (entity) q = q.eq('entity', entity)
    if (from) q = q.gte('occurred_at', `${from}T00:00:00-04:00`)
    if (to) q = q.lte('occurred_at', `${to}T23:59:59.999-04:00`)
    return q.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1).then((r) => ({ data: { rows: r.data ?? [], count: r.count ?? 0 }, error: r.error }))
  }, [entity, from, to, page])

  // Correos de los autores (solo si puede ver usuarios; si no, se muestra el id)
  const users = useQuery<{ id: string; email: string }[]>((sb) => (can('usuarios.ver') ? sb.rpc('admin_list_users') : Promise.resolve({ data: [], error: null })), [])
  const who = (id: string | null) => (id ? users.data?.find((u) => u.id === id)?.email ?? `${id.slice(0, 8)}…` : 'Sistema / SQL')

  const setFilter = (fn: () => void) => { fn(); setPage(1) }
  const pageCount = Math.max(1, Math.ceil((logs.data?.count ?? 0) / PAGE_SIZE))

  return (
    <AdminPage title="Actividad" description="Registro de cambios en clientes, cotizaciones, finanzas, contratos, servicios, configuración y permisos. No se puede editar ni borrar.">
      <div className="adm-toolbar">
        <Select label="Sección" className="adm-filter" placeholder="Todas" value={entity} onChange={(e) => setFilter(() => setEntity(e.target.value))}
          options={Object.entries(activityEntities).map(([value, label]) => ({ value, label }))} />
        <Input label="Desde" type="date" value={from} max={to || undefined} onChange={(e) => setFilter(() => setFrom(e.target.value))} />
        <Input label="Hasta" type="date" value={to} min={from || undefined} onChange={(e) => setFilter(() => setTo(e.target.value))} />
        {logs.data && <span className="adm-muted">{logs.data.count} registros</span>}
      </div>

      {logs.error ? <ErrorState message={logs.error} onRetry={logs.reload} /> : !logs.data ? <Skeleton height={44} lines={6} /> : logs.data.rows.length === 0 ? (
        <EmptyState title="Sin actividad" description={entity || from || to ? 'No hay cambios con estos filtros.' : 'Los cambios aparecerán aquí a medida que se usen los módulos.'} />
      ) : (
        <>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th scope="col">Fecha</th><th scope="col">Usuario</th><th scope="col">Acción</th><th scope="col">Sección</th><th scope="col">Detalle</th></tr></thead>
              <tbody>
                {logs.data.rows.map((l) => {
                  const changes = describeChanges(l)
                  return (
                    <tr key={l.id}>
                      <td data-label="Fecha">{new Date(l.occurred_at).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                      <td data-label="Usuario">{who(l.actor_id)}</td>
                      <td data-label="Acción">{activityActions[l.action] ?? l.action}</td>
                      <td data-label="Sección">{activityEntities[l.entity] ?? l.entity}</td>
                      <td data-label="Detalle" className="adm-log">
                        {changes.length === 0 ? <span className="adm-muted">—</span> : (
                          <details>
                            <summary>{changes.length === 1 ? changes[0]?.field : `${changes.length} campos`}</summary>
                            <dl>
                              {changes.map((c) => (
                                <div key={c.field}>
                                  <dt>{c.field}</dt>
                                  <dd>{c.before !== undefined && <><del>{c.before}</del> → </>}<ins>{c.after}</ins></dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
    </AdminPage>
  )
}
