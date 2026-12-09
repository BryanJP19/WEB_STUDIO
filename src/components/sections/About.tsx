import type { ReactNode } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import './sections.css'

type AboutProps = Omit<SectionWrapperProps, 'children'> & { paragraphs: string[]; points?: string[]; media?: ReactNode; footer?: ReactNode }

export function About({ paragraphs, points, media, footer, ...section }: AboutProps) {
  return (
    <SectionWrapper {...section}>
      <div className="about">
        <div className="about__text">
          {paragraphs.map((p) => <p key={p}>{p}</p>)}
          {points && <ul role="list" className="check-list">{points.map((p) => <li key={p}><CheckCircle2 size={20} aria-hidden="true" /> {p}</li>)}</ul>}
          {footer}
        </div>
        {media && <div className="about__media">{media}</div>}
      </div>
    </SectionWrapper>
  )
}
