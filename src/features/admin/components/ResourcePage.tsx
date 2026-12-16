import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button, EmptyState, ErrorState, Modal, Pagination, Select, Skeleton, useToast } from '@/components/ui'
import { cleanValues, mutate, useQuery } from '../lib/data'
import { AdminPage } from './AdminPage'
import { RecordForm, toFormValues, type FieldDef } from './RecordForm'
import { useAuth } from '../auth/AuthProvider'

export type Row = Record<string, unknown> & { id: string }

export interface ColumnDef { key: string; label: string; render?: (row: Row) => ReactNode; align?: 'end' }

export interface ResourceConfig {
  table: string
  title: string
  singular: string
  description?: string
  select?: string
  order?: { column: string; ascending?: boolean }
  columns: ColumnDef[]
  fields: FieldDef[]
  searchKeys?: string[]
  filter?: { key: string; label: string; options: { value: string; label: string }[] }
  defaults?: Record<string, unknown>
  rowLink?: (row: Row) => string
  rowActions?: (row: Row, reload: () => void) => ReactNode
  summary?: (rows: Row[]) => ReactNode
  /** Transforma los datos antes de guardar */
  beforeSave?: (values: Record<string, unknown>) => Record<string, unknown>
  canDelete?: boolean
  /** Módulo de permisos (p. ej. 'crm'): oculta Nuevo/Editar/Eliminar según crear/editar/eliminar */
  perm?: string
  /** Valida antes de guardar; devuelve un mensaje de error o null */
  validate?: (values: Record<string, unknown>) => string | null
}

const PAGE = 20

/** Pantalla CRUD genérica: tabla con búsqueda, filtro y paginación + formulario en modal */
export function ResourcePage({ config }: { config: ResourceConfig }) {
  const { table, fields } = config
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = useAuth()
  const allowed = (action: 'crear' | 'editar' | 'eliminar') => !config.perm || can(`${config.perm}.${action}`)
  const { data, error, loading, reload } = useQuery<Row[]>(
    (sb) => sb.from(table).select(config.select ?? '*').order(config.order?.column ?? 'created_at', { ascending: config.order?.ascending ?? false }).limit(1000),
    [table, config.select],
  )
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (data ?? []).filter((r) =>
      (!filter || String(r[config.filter!.key]) === filter) &&
      (!needle || (config.searchKeys ?? ['name']).some((k) => String(r[k] ?? '').toLowerCase().includes(needle))))
  }, [data, q, filter, config.filter, config.searchKeys])
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pageCount)
  const shown = rows.slice((current - 1) * PAGE, current * PAGE)

  const numeric = fields.filter((f) => f.type === 'number').map((f) => f.name)
  const booleans = fields.filter((f) => f.type === 'checkbox').map((f) => f.name)

  const save = async (values: Record<string, string | boolean>) => {
    let payload = cleanValues(values, numeric, booleans)
    if (config.beforeSave) payload = config.beforeSave(payload)
    const invalid = config.validate?.(payload)
    if (invalid) { toast.show(invalid, 'error'); return }
    try {
      // .select('id'): si RLS bloquea la escritura, Postgres no da error sino 0 filas; se comprueba
      let saved: unknown[] | null = null
      if (editing === 'new') saved = await mutate<unknown[]>((sb) => sb.from(table).insert(payload).select('id'))
      else if (editing) saved = await mutate<unknown[]>((sb) => sb.from(table).update(payload).eq('id', editing.id).select('id'))
      if (!saved?.length) throw new Error('No se guardó: tu usuario no tiene permiso o el registro ya no existe.')
      toast.show(`${config.singular} guardado`, 'success')
      setEditing(null)
      reload()
    } catch (e) {
      toast.show((e as Error).message, 'error')
    }
  }

  const remove = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      const gone = await mutate<unknown[]>((sb) => sb.from(table).delete().eq('id', deleting.id).select('id'))
      if (!gone?.length) throw new Error('No se eliminó: tu usuario no tiene permiso o el registro ya no existe.')
      toast.show(`${config.singular} eliminado`, 'success')
      setDeleting(null)
      reload()
    } catch (e) {
      toast.show((e as Error).message, 'error')
    } finally { setBusy(false) }
  }

  return (
    <AdminPage title={config.title} description={config.description}
      actions={allowed('crear') ? <Button iconLeft={<Plus size={18} />} onClick={() => setEditing('new')}>Nuevo</Button> : undefined}>
      {config.summary && data && config.summary(data)}
      <div className="adm-toolbar">
        <label className="adm-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Buscar</span>
          <input type="search" placeholder="Buscar…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} maxLength={80} />
        </label>
        {config.filter && (
          <Select label={config.filter.label} className="adm-filter" options={config.filter.options} placeholder="Todos" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1) }} />
        )}
        <span className="adm-muted">{rows.length} registros</span>
      </div>

      {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <Skeleton height={44} lines={6} /> : rows.length === 0 ? (
        <EmptyState title="Sin registros" description={q || filter ? 'Nada coincide con la búsqueda.' : `Aún no hay ${config.title.toLowerCase()}.`} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>{config.columns.map((c) => <th key={c.key} className={c.align === 'end' ? 'is-end' : undefined} scope="col">{c.label}</th>)}<th scope="col"><span className="sr-only">Acciones</span></th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={config.rowLink ? 'is-link' : undefined} onClick={config.rowLink ? (e) => { if (!(e.target as HTMLElement).closest('button, a')) navigate(config.rowLink!(r)) } : undefined}>
                  {config.columns.map((c, i) => (
                    <td key={c.key} className={c.align === 'end' ? 'is-end' : undefined} data-label={c.label}>
                      {i === 0 && config.rowLink ? <Link to={config.rowLink(r)}>{c.render ? c.render(r) : String(r[c.key] ?? '—')}</Link> : c.render ? c.render(r) : String(r[c.key] ?? '—')}
                    </td>
                  ))}
                  <td className="adm-table__actions">
                    {config.rowActions?.(r, reload)}
                    {allowed('editar') && <button type="button" className="icon-btn" onClick={() => setEditing(r)} aria-label={`Editar ${String(r.name ?? r.title ?? config.singular)}`}><Pencil size={16} /></button>}
                    {config.canDelete !== false && allowed('eliminar') && <button type="button" className="icon-btn" onClick={() => setDeleting(r)} aria-label={`Eliminar ${String(r.name ?? r.title ?? config.singular)}`}><Trash2 size={16} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pageCount > 1 && <Pagination page={current} pageCount={pageCount} onChange={setPage} />}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? `Nuevo: ${config.singular.toLowerCase()}` : `Editar ${config.singular.toLowerCase()}`} size="lg">
        {editing !== null && (
          <RecordForm fields={fields} initial={toFormValues(fields, editing === 'new' ? null : editing, config.defaults)} onSubmit={save} onCancel={() => setEditing(null)} />
        )}
      </Modal>

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="¿Eliminar registro?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>Cancelar</Button><Button variant="danger" loading={busy} onClick={() => void remove()}>Eliminar</Button></>}>
        <p>Se eliminará <strong>{String(deleting?.name ?? deleting?.title ?? 'este registro')}</strong>. Esta acción no se puede deshacer.</p>
      </Modal>
    </AdminPage>
  )
}
