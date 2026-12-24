import { useState } from 'react'
import { Badge, Button, Checkbox, EmptyState, ErrorState, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui'
import { useAiStatus } from '@/features/ai/useAiStatus'
import { AdminPage, StatCard } from '../components/AdminPage'
import { mutate, useQuery } from '../lib/data'

interface Agent { code: 'ventas' | 'soporte' | 'panel'; name: string; enabled: boolean; daily_limit: number; instructions: string | null; updated_at: string }
interface Usage { day: string; agent: string; requests: number; tokens_in: number; tokens_out: number }
interface Conversation {
  id: string; agent: string; status: string; title: string | null; message_count: number; updated_at: string
  lead_id: string | null; ticket_id: string | null; clients: { name: string } | null
}
interface Message { id: string; role: 'user' | 'assistant'; content: string; tools: string[]; created_at: string }
interface ToolLog { id: string; tool: string; ok: boolean; error: string | null; ms: number | null; created_at: string }

const agentLabel: Record<string, string> = { ventas: 'Ventas (web)', soporte: 'Soporte (portal)', panel: 'Panel interno' }
const privacy: Record<string, string> = {
  ventas: 'Recibe mensajes de visitantes. Con la clave gratuita de Gemini es el más adecuado para empezar.',
  soporte: 'Envía a Gemini datos de proyectos y facturas del cliente. Con la clave gratuita, Google puede revisar ese contenido: mejor activarlo con el plan de pago.',
  panel: 'Envía a Gemini datos internos (clientes, cobros). Con la clave gratuita, Google puede revisar ese contenido: mejor activarlo con el plan de pago.',
}
const when = (iso: string) => new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })
const fmt = (n: number) => Number(n).toLocaleString('es-DO')

function AgentCard({ agent, onSaved }: { agent: Agent; onSaved: () => void }) {
  const toast = useToast()
  const [enabled, setEnabled] = useState(agent.enabled)
  const [limit, setLimit] = useState(String(agent.daily_limit))
  const [notes, setNotes] = useState(agent.instructions ?? '')
  const [busy, setBusy] = useState(false)
  const dirty = enabled !== agent.enabled || Number(limit) !== agent.daily_limit || notes !== (agent.instructions ?? '')
  const save = async () => {
    const n = Number(limit)
    if (!Number.isInteger(n) || n < 1 || n > 10000) { toast.show('El límite diario debe estar entre 1 y 10 000', 'error'); return }
    setBusy(true)
    try {
      const r = await mutate<{ code: string }[]>((sb) => sb.from('ai_agents').update({ enabled, daily_limit: n, instructions: notes.trim() || null }).eq('code', agent.code).select('code'))
      if (!r?.length) throw new Error('No se guardó: tu usuario no tiene permiso.')
      toast.show('Asistente actualizado', 'success'); onSaved()
    } catch (e) { toast.show((e as Error).message, 'error') } finally { setBusy(false) }
  }
  return (
    <section className="adm-panel" aria-labelledby={`ai-${agent.code}`}>
      <h2 id={`ai-${agent.code}`} className="cluster">{agentLabel[agent.code]} <Badge tone={agent.enabled ? 'success' : 'neutral'}>{agent.enabled ? 'Encendido' : 'Apagado'}</Badge></h2>
      <p className="adm-muted">{privacy[agent.code]}</p>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <Checkbox label="Encendido" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <Input label="Límite de mensajes al día" type="number" min={1} max={10000} value={limit} onChange={(e) => setLimit(e.target.value)}
          hint="Protege la cuota gratuita de Gemini. Al llegar al límite, el asistente invita a escribir por WhatsApp." />
        <Textarea label="Notas del negocio para el asistente" rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)}
          hint="Horario, zonas que atienden, formas de pago… El asistente las usa como información; no cambian sus reglas ni los precios." />
        <div className="cluster"><Button type="submit" loading={busy} disabled={!dirty}>Guardar</Button></div>
      </form>
    </section>
  )
}

function ConversationDetail({ id }: { id: string }) {
  const msgs = useQuery<Message[]>((sb) => sb.from('ai_messages').select('id, role, content, tools, created_at').eq('conversation_id', id).order('created_at').limit(200), [id])
  const logs = useQuery<ToolLog[]>((sb) => sb.from('ai_tool_logs').select('id, tool, ok, error, ms, created_at').eq('conversation_id', id).order('created_at').limit(200), [id])
  if (msgs.error) return <ErrorState message={msgs.error} onRetry={msgs.reload} />
  if (!msgs.data) return <Skeleton lines={3} />
  return (
    <div className="stack">
      <ol className="adm-chat">
        {msgs.data.map((m) => (
          <li key={m.id} className={m.role === 'user' ? 'is-client' : 'is-team'}>
            <p className="adm-chat__meta">{m.role === 'user' ? 'Persona' : 'Asistente'} · {when(m.created_at)}{m.tools.length > 0 && <> · usó {m.tools.join(', ')}</>}</p>
            <p className="adm-prewrap">{m.content}</p>
          </li>
        ))}
      </ol>
      {(logs.data ?? []).length > 0 && (
        <details>
          <summary>Herramientas ({logs.data!.length})</summary>
          <ul className="adm-list">
            {logs.data!.map((l) => (
              <li key={l.id}><span>{l.tool} <small className="adm-muted">{l.ms ?? 0} ms</small>{l.error && <><br /><small className="adm-muted">{l.error}</small></>}</span><Badge tone={l.ok ? 'success' : 'danger'}>{l.ok ? 'OK' : 'Error'}</Badge></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

/** Centro de control de la IA: encender asistentes, límites, notas, consumo e historial */
export function AiControlPage() {
  const status = useAiStatus()
  const agents = useQuery<Agent[]>((sb) => sb.from('ai_agents').select('*').order('code'), [])
  const [since] = useState(() => new Date(Date.now() - 13 * 86_400_000).toISOString().slice(0, 10))
  const usage = useQuery<Usage[]>((sb) => sb.from('ai_usage').select('*').gte('day', since).order('day', { ascending: false }), [since])
  const [filter, setFilter] = useState('')
  const convs = useQuery<Conversation[]>((sb) => {
    let q = sb.from('ai_conversations').select('id, agent, status, title, message_count, updated_at, lead_id, ticket_id, clients(name)').order('updated_at', { ascending: false }).limit(100)
    if (filter) q = q.eq('agent', filter)
    return q
  }, [filter])
  const [open, setOpen] = useState<string | null>(null)
  const [today] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date()))

  const todayRows = (usage.data ?? []).filter((u) => u.day === today)
  const sum = (rows: Usage[], k: 'requests' | 'tokens_in' | 'tokens_out') => rows.reduce((a, r) => a + Number(r[k]), 0)

  return (
    <AdminPage title="Centro de IA" description="Asistentes de Web Studio: qué está encendido, cuánto se usa y qué conversaron.">
      {status && !status.configured && (
        <p className="adm-notice" role="status">
          <span><strong>La IA no está configurada.</strong> Faltan la clave de Gemini (<code>GEMINI_API_KEY</code>) y el modelo (<code>AI_MODEL</code>) en los secretos de la función <code>ai-chat</code> de Supabase. Puedes dejar los asistentes listos aquí; no responderán hasta entonces. Guía: docs/17-FASE-9-IA.md.</span>
        </p>
      )}
      <div className="adm-stats">
        <StatCard label="Mensajes hoy" value={fmt(sum(todayRows, 'requests'))} />
        <StatCard label="Mensajes en 14 días" value={fmt(sum(usage.data ?? [], 'requests'))} />
        <StatCard label="Tokens en 14 días" value={fmt(sum(usage.data ?? [], 'tokens_in') + sum(usage.data ?? [], 'tokens_out'))} hint="Entrada + salida" />
        <StatCard label="Conversaciones" value={fmt(convs.data?.length ?? 0)} hint={filter ? agentLabel[filter] : 'Últimas 100'} />
      </div>

      {agents.error ? <ErrorState message={agents.error} onRetry={agents.reload} /> : !agents.data ? <Skeleton height={120} lines={3} /> : (
        <div className="adm-grid-3">{agents.data.map((a) => <AgentCard key={`${a.code}-${a.updated_at}`} agent={a} onSaved={agents.reload} />)}</div>
      )}

      <section className="adm-panel" aria-labelledby="ai-conv">
        <h2 id="ai-conv">Conversaciones</h2>
        <div className="adm-toolbar">
          <Select label="Asistente" className="adm-filter" placeholder="Todos" value={filter} onChange={(e) => { setFilter(e.target.value); setOpen(null) }}
            options={Object.entries(agentLabel).map(([value, label]) => ({ value, label }))} />
        </div>
        {convs.error ? <ErrorState message={convs.error} onRetry={convs.reload} /> : !convs.data ? <Skeleton lines={4} /> : convs.data.length === 0 ? (
          <EmptyState title="Sin conversaciones todavía" description="Cuando alguien use un asistente, lo verás aquí con sus mensajes y las herramientas que usó." />
        ) : (
          <ul className="adm-list">
            {convs.data.map((c) => (
              <li key={c.id} className="adm-list__block">
                <button type="button" className="adm-linklike" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                  <span><strong>{c.title ?? 'Conversación'}</strong><br />
                    <small className="adm-muted">{agentLabel[c.agent]}{c.clients ? ` · ${c.clients.name}` : ''} · {c.message_count} mensajes · {when(c.updated_at)}</small></span>
                </button>
                <span className="cluster">
                  {c.lead_id && <Badge tone="info">Solicitud creada</Badge>}
                  {c.status === 'derivada' && <Badge tone="warning">Pasó a soporte</Badge>}
                </span>
                {open === c.id && <div className="adm-list__detail"><ConversationDetail id={c.id} /></div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminPage>
  )
}
