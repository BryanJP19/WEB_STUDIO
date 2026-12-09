import { useForm } from 'react-hook-form'
import { Button, Checkbox, Input, Select, Textarea, type SelectOption } from '@/components/ui'
import { useQuery } from '../lib/data'

export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'email' | 'tel' | 'url' | 'checkbox'
  options?: (SelectOption | string)[]
  /** Opciones cargadas de otra tabla: id + columna de etiqueta */
  relation?: { table: string; label: string }
  required?: boolean
  min?: number
  max?: number
  maxLength?: number
  hint?: string
  /** Ocupa las dos columnas */
  full?: boolean
}

type Values = Record<string, string | boolean>

function RelationSelect({ field, error, reg }: { field: FieldDef; error?: string; reg: ReturnType<ReturnType<typeof useForm<Values>>['register']> }) {
  const rel = field.relation!
  const { data, loading } = useQuery<Record<string, string>[]>((sb) => sb.from(rel.table).select(`id, ${rel.label}`).order(rel.label).limit(500), [rel.table, rel.label])
  const options = (data ?? []).map((r) => ({ value: r.id!, label: r[rel.label] ?? r.id! }))
  return <Select label={field.label} required={field.required} error={error} hint={field.hint} options={options} placeholder={loading ? 'Cargando…' : 'Selecciona…'} {...reg} />
}

/** Formulario generado a partir de una lista de campos. Devuelve valores crudos (texto/boolean). */
export function RecordForm({ fields, initial, onSubmit, onCancel, submitLabel = 'Guardar' }: {
  fields: FieldDef[]; initial: Values; onSubmit: (v: Values) => Promise<void>; onCancel: () => void; submitLabel?: string
}) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ defaultValues: initial })

  return (
    <form className="adm-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="adm-form__grid">
        {fields.map((f) => {
          const err = errors[f.name]?.message as string | undefined
          const reg = register(f.name, {
            required: f.required && f.type !== 'checkbox' ? `${f.label} es obligatorio` : false,
            min: f.min !== undefined ? { value: f.min, message: `Mínimo ${f.min}` } : undefined,
            max: f.max !== undefined ? { value: f.max, message: `Máximo ${f.max}` } : undefined,
            maxLength: { value: f.maxLength ?? (f.type === 'textarea' ? 4000 : 200), message: 'Texto demasiado largo' },
            validate: f.type === 'email' ? (v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v)) || 'Correo no válido' : undefined,
          })
          const cls = f.full || f.type === 'textarea' ? 'adm-form__full' : undefined
          if (f.type === 'checkbox') return <Checkbox key={f.name} className={cls} label={f.label} description={f.hint} {...reg} />
          if (f.type === 'textarea') return <Textarea key={f.name} className={cls} label={f.label} required={f.required} error={err} hint={f.hint} {...reg} />
          if (f.relation) return <div key={f.name} className={cls}><RelationSelect field={f} error={err} reg={reg} /></div>
          if (f.type === 'select') return <Select key={f.name} className={cls} label={f.label} required={f.required} error={err} hint={f.hint} options={f.options ?? []} placeholder={f.required ? undefined : '—'} {...reg} />
          return <Input key={f.name} className={cls} label={f.label} type={f.type ?? 'text'} required={f.required} error={err} hint={f.hint}
            inputMode={f.type === 'number' ? 'decimal' : undefined} step={f.type === 'number' ? 'any' : undefined} {...reg} />
        })}
      </div>
      <div className="adm-form__actions">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={isSubmitting}>{submitLabel}</Button>
      </div>
    </form>
  )
}

/** Convierte una fila de la BD en valores de formulario */
export function toFormValues(fields: FieldDef[], row?: Record<string, unknown> | null, defaults: Record<string, unknown> = {}): Values {
  const out: Values = {}
  for (const f of fields) {
    const v = row ? row[f.name] : defaults[f.name]
    out[f.name] = f.type === 'checkbox' ? Boolean(v ?? defaults[f.name] ?? false) : v == null ? '' : String(v)
  }
  return out
}
