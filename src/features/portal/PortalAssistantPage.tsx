import { useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { Button, Skeleton } from '@/components/ui'
import { ChatPanel } from '@/features/ai/ChatPanel'
import { useAiStatus } from '@/features/ai/useAiStatus'

/** Asistente de soporte del portal: ve solo los datos del cliente y deriva a una persona con una solicitud */
export function PortalAssistantPage() {
  const status = useAiStatus()
  const [ticket, setTicket] = useState(false)
  return (
    <div className="stack ptl-stack">
      <Button to="/portal" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} />}>Volver</Button>
      <h1 id="ptl-ai">Asistente</h1>
      <section className="adm-panel" aria-labelledby="ptl-ai">
        {!status ? <Skeleton lines={3} /> : !(status.configured && status.agents.soporte) ? (
          <>
            <p className="adm-muted">El asistente no está activo en este momento. Escríbenos con una solicitud y te respondemos.</p>
            <Button to="/portal/soporte/nuevo" iconLeft={<Plus size={16} />}>Nueva solicitud</Button>
          </>
        ) : (
          <>
            <p className="adm-muted">Pregunta por tus proyectos, facturas o solicitudes. Si hace falta una persona, el asistente abre una solicitud por ti.</p>
            <ChatPanel
              agent="soporte"
              greeting="¡Hola! Puedo contarte cómo van tus proyectos, qué facturas tienes pendientes o el estado de tus solicitudes. ¿En qué te ayudo?"
              suggestions={['¿Cómo va mi proyecto?', '¿Tengo facturas pendientes?', 'Necesito un cambio en mi web']}
              note="Respuestas automáticas con IA (Google Gemini), con los datos de tu cuenta. No compartas contraseñas ni datos de tarjetas."
              onEvent={(e) => { if (e.ticketCreated) setTicket(true) }}
            />
            {ticket && <p className="adm-muted" role="status">Tu solicitud quedó registrada. La verás en <a href="/portal">tu inicio</a>, en Soporte.</p>}
          </>
        )}
      </section>
    </div>
  )
}
