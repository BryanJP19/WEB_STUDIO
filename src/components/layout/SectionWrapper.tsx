import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { Container } from './Container'
import './layout.css'

export interface SectionWrapperProps {
  id?: string
  eyebrow?: string
  title?: ReactNode
  lead?: ReactNode
  /** Tema de la sección: oscuro (por defecto), claro o superficie alterna */
  tone?: 'dark' | 'light' | 'alt'
  align?: 'left' | 'center'
  narrow?: boolean
  actions?: ReactNode
  className?: string
  headingLevel?: 1 | 2
  children?: ReactNode
}

/** Sección con encabezado estándar (antetítulo, título, entradilla) */
export function SectionWrapper({ id, eyebrow, title, lead, tone = 'dark', align = 'left', narrow, actions, className, headingLevel = 2, children }: SectionWrapperProps) {
  const H = headingLevel === 1 ? 'h1' : 'h2'
  const headingId = id ? `${id}-title` : undefined
  return (
    <section id={id} aria-labelledby={title ? headingId : undefined} className={cn('section', tone === 'light' && 'theme-light', tone === 'alt' && 'section--alt', className)}>
      <Container narrow={narrow}>
        {(eyebrow || title || lead) && (
          <header className={cn('section__header', align === 'center' && 'section__header--center')}>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            {title && <H id={headingId} className="section__title">{title}</H>}
            {lead && <p className="section__lead">{lead}</p>}
            {actions && <div className="section__actions">{actions}</div>}
          </header>
        )}
        {children}
      </Container>
    </section>
  )
}
