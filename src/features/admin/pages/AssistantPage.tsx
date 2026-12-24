import { Bot } from 'lucide-react'
import { Button, Skeleton } from '@/components/ui'
import { ChatPanel } from '@/features/ai/ChatPanel'
import { useAiStatus } from '@/features/ai/useAiStatus'
import { AdminPage } from '../components/AdminPage'
import { useAuth } from '../auth/AuthProvider'

/** Asistente interno: consulta datos reales con los permisos de quien pregunta. Solo lectura. */
export function AssistantPage() {
  const { can } = useAuth()
  const status = useAiStatus()
  const admin = can('ia.administrar')
  const on = status?.configured && status.agents.panel
  return (
    <AdminPage title="Asistente IA" description="Pregunta por clientes, cobros, cotizaciones, tareas o tickets. Responde con datos reales y solo con lo que tu rol puede ver."
      actions={admin ? <Button to="/admin/ia" variant="outline" iconLeft={<Bot size={16} />}>Centro de IA</Button> : undefined}>
      {!status ? <Skeleton lines={4} /> : !on ? (
        <section className="adm-panel">
          <h2>El asistente no está activo</h2>
          <p className="adm-muted">
            {!status.configured
              ? 'Falta configurar la IA: la clave de Gemini y el modelo se guardan en Supabase (guía: docs/17-FASE-9-IA.md).'
              : 'Está configurado, pero el asistente del panel está apagado.'}{' '}
            {admin ? 'Puedes encenderlo en el Centro de IA.' : 'Pídele a un administrador que lo active.'}
          </p>
        </section>
      ) : (
        <section className="adm-panel">
          <ChatPanel
            agent="panel"
            greeting="Hola. Puedo consultar el resumen del negocio, buscar clientes y ver facturas pendientes, cotizaciones abiertas, tareas y tickets. Solo consulto: los cambios se hacen en cada sección del panel."
            suggestions={['¿Cuánto nos deben y qué facturas están vencidas?', '¿Qué cotizaciones esperan respuesta?', 'Mis tareas pendientes', 'Resumen del último mes']}
            note="Respuestas generadas con IA (Google Gemini) a partir de los datos que tu rol puede ver. Comprueba las cifras importantes en su sección antes de decidir."
          />
        </section>
      )}
    </AdminPage>
  )
}
