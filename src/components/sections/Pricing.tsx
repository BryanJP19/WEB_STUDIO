import type { ComponentProps, ReactNode } from 'react'
import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import { PriceCard } from '@/components/business'
import './sections.css'

type Plan = ComponentProps<typeof PriceCard> & { id: string }

export function Pricing({ plans, toolbar, note, ...section }: Omit<SectionWrapperProps, 'children'> & { plans: Plan[]; toolbar?: ReactNode; note?: ReactNode }) {
  return (
    <SectionWrapper {...section}>
      {toolbar && <div className="pricing__toolbar">{toolbar}</div>}
      <ul role="list" className="pricing__grid">
        {plans.map(({ id, ...p }) => <li key={id} style={{ display: 'grid' }}><PriceCard {...p} /></li>)}
      </ul>
      {note && <div className="pricing__note">{note}</div>}
    </SectionWrapper>
  )
}
