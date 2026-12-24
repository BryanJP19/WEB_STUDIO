import { useEffect, useState } from 'react'
import { aiStatus, type AiStatus } from './aiApi'

/** Estado de la IA (null mientras se consulta). Nunca falla: si no responde, todo apagado. */
export function useAiStatus(): AiStatus | null {
  const [status, setStatus] = useState<AiStatus | null>(null)
  useEffect(() => {
    let alive = true
    void aiStatus().then((s) => { if (alive) setStatus(s) })
    return () => { alive = false }
  }, [])
  return status
}
