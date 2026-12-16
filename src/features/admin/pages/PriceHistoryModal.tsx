import { EmptyState, ErrorState, Modal, Skeleton } from '@/components/ui'
import { formatDOP } from '@/utils/format'
import { useQuery } from '../lib/data'
import { useTeam } from '../lib/team'

interface Change { id: number; changed_by: string | null; old_price: number | null; new_price: number | null; old_cost: number | null; new_cost: number | null; changed_at: string }

const diff = (a: number | null, b: number | null) => (Number(a) === Number(b) ? formatDOP(Number(b ?? 0)) : `${formatDOP(Number(a ?? 0))} → ${formatDOP(Number(b ?? 0))}`)

/** Historial de cambios de precio y costo de un servicio (tabla price_changes, la llena un trigger) */
export function PriceHistoryModal({ serviceId, serviceName, onClose }: { serviceId: string; serviceName: string; onClose: () => void }) {
  const { nameOf } = useTeam()
  const h = useQuery<Change[]>((sb) => sb.from('price_changes').select('id, old_price, new_price, old_cost, new_cost, changed_at, changed_by').eq('service_id', serviceId).order('changed_at', { ascending: false }).limit(100), [serviceId])
  return (
    <Modal open onClose={onClose} title={`Historial de precios · ${serviceName}`} size="lg">
      {h.error ? <ErrorState message={h.error} onRetry={h.reload} /> : !h.data ? <Skeleton lines={3} /> : h.data.length === 0 ? (
        <EmptyState title="Sin cambios registrados" description="Cuando cambies el precio o el costo aparecerá aquí, con la fecha y quién lo cambió." />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th scope="col">Fecha</th><th scope="col">Quién</th><th scope="col" className="is-end">Precio</th><th scope="col" className="is-end">Costo</th></tr></thead>
            <tbody>
              {h.data.map((c) => (
                <tr key={c.id}>
                  <td data-label="Fecha">{new Date(c.changed_at).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td data-label="Quién">{c.changed_by ? nameOf(c.changed_by) : 'Sistema / SQL'}</td>
                  <td data-label="Precio" className="is-end">{diff(c.old_price, c.new_price)}</td>
                  <td data-label="Costo" className="is-end">{diff(c.old_cost, c.new_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
