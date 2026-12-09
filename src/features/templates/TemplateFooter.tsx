import type { TemplateBusiness } from './shared'

/** Pie común de plantillas: contacto, horario y aviso de demo */
export function TemplateFooter({ business, className }: { business: TemplateBusiness; className?: string }) {
  return (
    <footer className={className}>
      <div className="tpl-container tpl-footer__grid">
        <div>
          <strong>{business.name}</strong>
          <p>{business.tagline}</p>
        </div>
        <div>
          <strong>Contacto</strong>
          <p>{business.phoneDisplay}{business.email && <><br />{business.email}</>}</p>
          <p>{business.address}</p>
        </div>
        <div>
          <strong>Horario</strong>
          {business.hours.map((h) => <p key={h.days}>{h.days}: {h.time}</p>)}
        </div>
      </div>
      <p className="tpl-container tpl-footer__copy">© {new Date().getFullYear()} {business.name}</p>
    </footer>
  )
}
