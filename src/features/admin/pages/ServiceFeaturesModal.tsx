import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Input, Modal, Spinner, useToast } from '@/components/ui'
import { mutate, useQuery } from '../lib/data'

interface Feature { id: string; label: string; sort_order: number }

/** Lista editable de características de un servicio (tabla service_features) */
export function ServiceFeaturesModal({ serviceId, serviceName, onClose }: { serviceId: string; serviceName: string; onClose: () => void }) {
  const toast = useToast()
  const { data, loading, reload } = useQuery<Feature[]>((sb) => sb.from('service_features').select('id, label, sort_order').eq('service_id', serviceId).order('sort_order'), [serviceId])
  const [label, setLabel] = useState('')

  const add = async () => {
    const text = label.trim()
    if (!text) return
    try {
      await mutate((sb) => sb.from('service_features').insert({ service_id: serviceId, label: text.slice(0, 200), sort_order: (data?.length ?? 0) + 1 }))
      setLabel('')
      reload()
    } catch (e) { toast.show((e as Error).message, 'error') }
  }
  const remove = async (id: string) => {
    try { await mutate((sb) => sb.from('service_features').delete().eq('id', id)); reload() } catch (e) { toast.show((e as Error).message, 'error') }
  }

  return (
    <Modal open onClose={onClose} title={`Características · ${serviceName}`}>
      {loading && !data ? <Spinner label="Cargando" /> : (
        <ul className="adm-list">
          {(data ?? []).map((f) => (
            <li key={f.id}><span>{f.label}</span><button type="button" className="icon-btn" onClick={() => void remove(f.id)} aria-label={`Quitar ${f.label}`}><Trash2 size={16} /></button></li>
          ))}
          {data?.length === 0 && <li className="adm-muted">Sin características todavía.</li>}
        </ul>
      )}
      <form className="adm-inline-form" onSubmit={(e) => { e.preventDefault(); void add() }}>
        <Input label="Nueva característica" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200} />
        <Button type="submit" disabled={!label.trim()}>Añadir</Button>
      </form>
    </Modal>
  )
}
