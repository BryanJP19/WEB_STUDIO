import { Container } from '@/components/layout'
import './sections.css'

/** Cifras destacadas. Usar SOLO datos verificables. */
export function Statistics({ items, label }: { items: { value: string; label: string }[]; label: string }) {
  return (
    <section className="stats" aria-label={label}>
      <Container>
        <dl className="stats__grid">
          {items.map((s) => <div key={s.label} className="stats__item"><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
        </dl>
      </Container>
    </section>
  )
}
