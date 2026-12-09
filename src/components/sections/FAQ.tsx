import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import { Accordion } from '@/components/ui'
import type { FAQItem } from '@/types'
import './sections.css'

export function FAQ({ items, ...section }: Omit<SectionWrapperProps, 'children'> & { items: FAQItem[] }) {
  return (
    <SectionWrapper narrow {...section}>
      <Accordion defaultOpen={['faq-0']} items={items.map((f, i) => ({ id: `faq-${i}`, title: f.q, content: <p>{f.a}</p> }))} />
    </SectionWrapper>
  )
}
