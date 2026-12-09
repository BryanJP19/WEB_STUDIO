import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'
import './ui.css'

interface FieldShellProps {
  label: string
  error?: string
  hint?: string
  required?: boolean
  className?: string
}

function FieldShell({ id, label, error, hint, required, className, children }: FieldShellProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn('field', error && 'field--error', className)}>
      <label htmlFor={id} className="field__label">
        {label}{required && <span className="field__req" aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="field__hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field__error" role="alert">{error}</p>}
    </div>
  )
}

const describedBy = (id: string, error?: string, hint?: string) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined

export type InputProps = FieldShellProps & InputHTMLAttributes<HTMLInputElement>
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, error, hint, required, className, id, ...rest }, ref) {
  const auto = useId(); const fid = id ?? auto
  return (
    <FieldShell id={fid} label={label} error={error} hint={hint} required={required} className={className}>
      <input ref={ref} id={fid} className="control" aria-invalid={error ? true : undefined} aria-required={required || undefined} aria-describedby={describedBy(fid, error, hint)} {...rest} />
    </FieldShell>
  )
})

export type TextareaProps = FieldShellProps & TextareaHTMLAttributes<HTMLTextAreaElement>
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, error, hint, required, className, id, rows = 4, ...rest }, ref) {
  const auto = useId(); const fid = id ?? auto
  return (
    <FieldShell id={fid} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea ref={ref} id={fid} rows={rows} className="control control--textarea" aria-invalid={error ? true : undefined} aria-required={required || undefined} aria-describedby={describedBy(fid, error, hint)} {...rest} />
    </FieldShell>
  )
})

export interface SelectOption { value: string; label: string }
export type SelectProps = FieldShellProps & SelectHTMLAttributes<HTMLSelectElement> & { options: (SelectOption | string)[]; placeholder?: string }
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, error, hint, required, className, id, options, placeholder, ...rest }, ref) {
  const auto = useId(); const fid = id ?? auto
  return (
    <FieldShell id={fid} label={label} error={error} hint={hint} required={required} className={className}>
      <select ref={ref} id={fid} className="control control--select" aria-invalid={error ? true : undefined} aria-required={required || undefined} aria-describedby={describedBy(fid, error, hint)} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o
          return <option key={opt.value} value={opt.value}>{opt.label}</option>
        })}
      </select>
    </FieldShell>
  )
})

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode; description?: string; error?: string }
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, description, error, className, id, ...rest }, ref) {
  const auto = useId(); const fid = id ?? auto
  return (
    <div className={cn('check', error && 'field--error', className)}>
      <input ref={ref} id={fid} type="checkbox" className="check__input" aria-invalid={error ? true : undefined} aria-describedby={error ? `${fid}-error` : description ? `${fid}-desc` : undefined} {...rest} />
      <label htmlFor={fid} className="check__label">
        <span>{label}</span>
        {description && <small id={`${fid}-desc`}>{description}</small>}
      </label>
      {error && <p id={`${fid}-error`} className="field__error" role="alert">{error}</p>}
    </div>
  )
})
