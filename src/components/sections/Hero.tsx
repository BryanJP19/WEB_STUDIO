import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Container } from '@/components/layout'
import './sections.css'

interface HeroProps {
  eyebrow?: string
  title: ReactNode
  lead: ReactNode
  actions?: ReactNode
  highlights?: string[]
  media?: ReactNode
}

export function Hero({ eyebrow, title, lead, actions, highlights, media }: HeroProps) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__bg" aria-hidden="true" />
      <Container className="hero__grid">
        <div className="hero__copy reveal">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 id="hero-title" className="hero__title">{title}</h1>
          <p className="hero__lead">{lead}</p>
          {actions && <div className="hero__actions">{actions}</div>}
          {highlights && (
            <ul role="list" className="hero__highlights">
              {highlights.map((h) => <li key={h}><Check size={16} aria-hidden="true" /> {h}</li>)}
            </ul>
          )}
        </div>
        {media && <div className="hero__media reveal">{media}</div>}
      </Container>
    </section>
  )
}
