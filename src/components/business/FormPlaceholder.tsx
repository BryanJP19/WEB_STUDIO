import { Skeleton } from '@/components/ui'
import './business.css'

/** Reserva el espacio de un formulario mientras se descarga (evita saltos de diseño) */
export function FormPlaceholder({ height = 520, label = 'Cargando formulario…' }: { height?: number; label?: string }) {
  return (
    <div className="form-placeholder" style={{ minHeight: height }} role="status" aria-label={label}>
      <Skeleton height={48} lines={5} />
    </div>
  )
}
