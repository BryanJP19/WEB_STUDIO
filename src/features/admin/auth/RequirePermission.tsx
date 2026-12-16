import type { ReactNode } from 'react'
import { ShieldAlert } from 'lucide-react'
import { EmptyState } from '@/components/ui'
import { useAuth } from './AuthProvider'

/**
 * Muestra la pantalla solo si el usuario tiene el permiso. Es una ayuda de
 * interfaz: aunque se saltara, RLS y las funciones de la base niegan los datos.
 */
export function RequirePermission({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAuth()
  if (can(perm)) return <>{children}</>
  return (
    <EmptyState
      icon={ShieldAlert}
      title="No tienes acceso a esta sección"
      description={`Tu rol no incluye el permiso «${perm}». Pide a un administrador que lo revise.`}
    />
  )
}
