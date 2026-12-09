import type { LucideIcon } from 'lucide-react'
import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import { ServiceCard } from '@/components/business'
import './sections.css'

export interface ServiceItem { icon: LucideIcon; title: string; text: string; to?: string; tags?: string[] }

export function Services({ items, ...section }: Omit<SectionWrapperProps, 'children'> & { items: ServiceItem[] }) {
  return (
    <SectionWrapper {...section}>
      <ul role="list" className="grid-auto" style={{ ['--min' as string]: '300px' }}>
        {items.map((s) => <li key={s.title} style={{ display: 'grid' }}><ServiceCard icon={s.icon} title={s.title} text={s.text} to={s.to} tags={s.tags} /></li>)}
      </ul>
    </SectionWrapper>
  )
}
