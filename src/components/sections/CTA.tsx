import type { ReactNode } from 'react'
import { Container } from '@/components/layout'
import './sections.css'

export function CTA({ title, text, actions, id }: { title: ReactNode; text?: ReactNode; actions: ReactNode; id?: string }) {
  return (
    <section id={id} className="cta-band" aria-labelledby={id ? `${id}-title` : undefined}>
      <Container>
        <div className="cta-band__box">
          <div>
            <h2 id={id ? `${id}-title` : undefined}>{title}</h2>
            {text && <p>{text}</p>}
          </div>
          <div className="cta-band__actions">{actions}</div>
        </div>
      </Container>
    </section>
  )
}
