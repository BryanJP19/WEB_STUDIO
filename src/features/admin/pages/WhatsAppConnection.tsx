import { useEffect, useState } from 'react'
import { PlugZap } from 'lucide-react'
import { waConnection, type WaConnection } from '../lib/waApi'

/** Estado de la conexión con Meta (null mientras se consulta) */
export function useWaConnection(): WaConnection | null {
  const [state, setState] = useState<WaConnection | null>(null)
  useEffect(() => {
    let alive = true
    void waConnection().then((s) => { if (alive) setState(s) })
    return () => { alive = false }
  }, [])
  return state
}

/** Aviso honesto cuando la integración no está activa: nada se simula */
export function WaConnectionNotice({ state }: { state: WaConnection | null }) {
  if (state == null || state === 'conectado') return null
  return (
    <p className="adm-notice" role="status">
      <PlugZap size={16} aria-hidden="true" />
      <span>
        <strong>WhatsApp Cloud API todavía no está conectado.</strong>{' '}
        {state === 'sin_funcion'
          ? 'Faltan desplegar las funciones whatsapp-webhook y whatsapp-send en Supabase.'
          : 'Las funciones están desplegadas, pero faltan los datos de Meta (token y número).'}{' '}
        Mientras tanto, los mensajes siguen llegando solo a la app del teléfono y desde aquí no se envía nada. Guía: docs/16-FASE-8-WHATSAPP.md.
      </span>
    </p>
  )
}
