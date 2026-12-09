import type { ReactNode } from 'react'
import { Check, Minus } from 'lucide-react'
import { cn } from '@/utils/cn'
import './business.css'

interface PriceCardProps {
  name: string
  price: string
  /** Texto pequeño sobre el precio, p. ej. "Desde" */
  pricePrefix?: string
  period?: string
  summary?: string
  features: string[]
  limitations?: string[]
  meta?: { label: string; value: string }[]
  highlight?: boolean
  badge?: string
  actions?: ReactNode
}

export function PriceCard({ name, price, pricePrefix, period, summary, features, limitations, meta, highlight, badge, actions }: PriceCardProps) {
  return (
    <article className={cn('price-card', highlight && 'price-card--highlight')}>
      {badge && <span className="price-card__badge">{badge}</span>}
      <h3 className="price-card__name">{name}</h3>
      {summary && <p className="price-card__summary">{summary}</p>}
      <p className="price-card__price">{pricePrefix && <small>{pricePrefix}</small>}{price}{period && <span>{period}</span>}</p>
      {meta && (
        <dl className="price-card__meta">
          {meta.map((m) => <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}
        </dl>
      )}
      <ul role="list" className="price-card__list">
        {features.map((f) => <li key={f}><Check size={18} aria-hidden="true" /> {f}</li>)}
      </ul>
      {limitations && limitations.length > 0 && (
        <details className="price-card__limits">
          <summary>Qué no incluye</summary>
          <ul role="list">{limitations.map((l) => <li key={l}><Minus size={16} aria-hidden="true" /> {l}</li>)}</ul>
        </details>
      )}
      {actions && <div className="price-card__actions">{actions}</div>}
    </article>
  )
}
