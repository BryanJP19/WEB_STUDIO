import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import { TestimonialCard } from '@/components/business'
import type { Testimonial } from '@/types'
import './sections.css'

/** Testimonios reales. Si la lista está vacía la sección no se muestra. */
export function Testimonials({ items, ...section }: Omit<SectionWrapperProps, 'children'> & { items: Testimonial[] }) {
  if (!items.length) return null
  return (
    <SectionWrapper {...section}>
      <ul role="list" className="grid-auto">
        {items.map((t) => <li key={t.author}><TestimonialCard quote={t.quote} author={t.author} role={t.role} /></li>)}
      </ul>
    </SectionWrapper>
  )
}
