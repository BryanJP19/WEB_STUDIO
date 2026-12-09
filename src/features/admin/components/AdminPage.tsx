import type { ReactNode } from 'react'
import { Badge, type BadgeTone } from '@/components/ui'

/** Cabecera estándar de una pantalla del panel */
export function AdminPage({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <h1>{title}</h1>
          {description && <p className="adm-muted">{description}</p>}
        </div>
        {actions && <div className="adm-page__actions no-print">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

export function StatCard({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'success' | 'danger' | 'warning' | 'accent' }) {
  return (
    <div className={`adm-stat${tone ? ` adm-stat--${tone}` : ''}`}>
      <p className="adm-stat__label">{label}</p>
      <p className="adm-stat__value">{value}</p>
      {hint && <p className="adm-stat__hint">{hint}</p>}
    </div>
  )
}

export function StatusBadge({ map, value }: { map: Record<string, { label: string; tone: BadgeTone }>; value: string | null | undefined }) {
  const v = value ? map[value] : undefined
  return <Badge tone={v?.tone ?? 'neutral'}>{v?.label ?? value ?? '—'}</Badge>
}
