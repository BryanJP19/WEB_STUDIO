import type { LucideIcon } from 'lucide-react'
import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import './sections.css'

export interface FeatureItem { icon?: LucideIcon; title: string; text: string }

/** Lista de características o diferenciadores con icono */
export function Features({ items, numbered, ...section }: Omit<SectionWrapperProps, 'children'> & { items: FeatureItem[]; numbered?: boolean }) {
  const List = numbered ? 'ol' : 'ul'
  return (
    <SectionWrapper {...section}>
      <List role="list" className={numbered ? 'features features--numbered' : 'features'}>
        {items.map((f, i) => (
          <li key={f.title} className="feature">
            {numbered
              ? <span className="feature__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              : f.icon && <span className="feature__icon"><f.icon size={22} aria-hidden="true" /></span>}
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </li>
        ))}
      </List>
    </SectionWrapper>
  )
}
