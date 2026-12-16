import { useForm, useWatch } from 'react-hook-form'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { useQuery } from '../lib/data'
import { stages, type Stage } from '../lib/crm'

export interface OpportunityRow {
  id: string; title: string; stage: Stage; value: number; probability: number; expected_close: string | null
  client_id: string | null; lead_id: string | null; owner_id: string | null; source: string | null; notes: string | null
  lost_reason: string | null; closed_at: string | null; updated_at: string
  clients?: { name: string } | null; leads?: { name: string } | null
}

export interface OpportunityValues {
  title: string; client_id: string; stage: Stage; value: string; probability: string
  expected_close: string; owner_id: string; source: string; notes: string
}

/** Oportunidad nueva o existente. Etapa «perdida» se gestiona aparte (pide motivo). */
export function OpportunityForm({ initial, team, fixedClientId, onSubmit, onCancel }: {
  initial?: Partial<OpportunityRow>
  team: { id: string; name: string }[]
  /** Si viene de la ficha del cliente, no se elige cliente */
  fixedClientId?: string
  onSubmit: (v: Record<string, unknown>) => Promise<void>
  onCancel: () => void
}) {
  const clients = useQuery<{ id: string; name: string }[]>((sb) => (fixedClientId ? Promise.resolve({ data: [], error: null }) : sb.from('clients').select('id, name').order('name').limit(1000)), [fixedClientId])
  const editableStages = stages.filter((s) => s.id !== 'perdida' || initial?.stage === 'perdida')
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<OpportunityValues>({
    defaultValues: {
      title: initial?.title ?? '',
      client_id: fixedClientId ?? initial?.client_id ?? '',
      stage: initial?.stage ?? 'nuevo',
      value: initial?.value != null ? String(initial.value) : '',
      probability: String(initial?.probability ?? 10),
      expected_close: initial?.expected_close ?? '',
      owner_id: initial?.owner_id ?? '',
      source: initial?.source ?? '',
      notes: initial?.notes ?? '',
    },
  })

  const submit = (v: OpportunityValues) => onSubmit({
    title: v.title.trim(),
    client_id: fixedClientId ?? (v.client_id || null),
    stage: v.stage,
    value: Number(v.value || 0),
    probability: Number(v.probability || 0),
    expected_close: v.expected_close || null,
    owner_id: v.owner_id || null,
    source: v.source.trim() || null,
    notes: v.notes.trim() || null,
  })

  return (
    <form className="adm-form" onSubmit={handleSubmit(submit)} noValidate>
      <div className="adm-form__grid">
        <Input className="adm-form__full" label="Título" required placeholder="Ej.: Tienda online · Colmado Rosa" error={errors.title?.message}
          {...register('title', { required: 'Escribe un título', minLength: { value: 2, message: 'Mínimo 2 caracteres' }, maxLength: { value: 160, message: 'Máximo 160 caracteres' } })} />
        {!fixedClientId && (
          <Select label="Cliente" required error={errors.client_id?.message} placeholder={clients.loading ? 'Cargando…' : 'Selecciona…'}
            options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            {...register('client_id', { validate: (v) => !!v || !!initial?.lead_id || 'Elige un cliente' })} />
        )}
        <Select label="Etapa" required options={editableStages.map((s) => ({ value: s.id, label: s.label }))}
          {...register('stage', { onChange: (e) => { const st = stages.find((s) => s.id === e.target.value); if (st) setValue('probability', String(st.probability)) } })} />
        <Input label="Valor estimado (RD$)" type="number" min={0} step="any" inputMode="decimal" error={errors.value?.message}
          {...register('value', { min: { value: 0, message: 'No puede ser negativo' } })} />
        <Input label="Probabilidad (%)" type="number" min={0} max={100} step={5} error={errors.probability?.message}
          {...register('probability', { min: { value: 0, message: 'Entre 0 y 100' }, max: { value: 100, message: 'Entre 0 y 100' } })} />
        <Input label="Cierre esperado" type="date" {...register('expected_close')} />
        <Select label="Responsable" placeholder="Sin asignar" options={team.map((t) => ({ value: t.id, label: t.name }))} {...register('owner_id')} />
        <Input label="Origen" placeholder="Web, referido, Instagram…" {...register('source', { maxLength: { value: 80, message: 'Máximo 80' } })} />
        <Textarea className="adm-form__full" label="Notas" rows={3} {...register('notes', { maxLength: { value: 4000, message: 'Demasiado largo' } })} />
      </div>
      <div className="adm-form__actions">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={isSubmitting}>Guardar</Button>
      </div>
    </form>
  )
}

/** Motivo de pérdida (obligatorio en la base: mínimo 3 caracteres) */
export function LostReasonForm({ reasons, onSubmit, onCancel }: { reasons: string[]; onSubmit: (reason: string) => Promise<void>; onCancel: () => void }) {
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<{ reason: string; detail: string }>({ defaultValues: { reason: '', detail: '' } })
  const reason = useWatch({ control, name: 'reason' })
  return (
    <form className="adm-form" onSubmit={handleSubmit((v) => onSubmit(v.reason === 'Otro' ? v.detail.trim() : [v.reason, v.detail.trim()].filter(Boolean).join(' · ')))} noValidate>
      <Select label="Motivo" required placeholder="Selecciona…" options={reasons} error={errors.reason?.message} {...register('reason', { required: 'Elige un motivo' })} />
      <Input label={reason === 'Otro' ? 'Explica el motivo' : 'Detalle (opcional)'} required={reason === 'Otro'} error={errors.detail?.message}
        {...register('detail', { validate: (v) => reason !== 'Otro' || v.trim().length >= 3 || 'Escribe al menos 3 caracteres', maxLength: { value: 250, message: 'Máximo 250' } })} />
      <div className="adm-form__actions">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="danger" loading={isSubmitting}>Marcar como perdida</Button>
      </div>
    </form>
  )
}
