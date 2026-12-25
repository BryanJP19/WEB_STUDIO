import { Link } from 'react-router'
import { LayoutTemplate } from 'lucide-react'
import { SectionWrapper } from '@/components/layout'
import { sectors } from '@/data/content'
import './sectors.css'

/** Soluciones por sector, con el servicio y la plantilla que mejor encajan */
export function SectorsSection() {
  return (
    <SectionWrapper id="sectores" eyebrow="Soluciones por sector" title="Pensado para el tipo de negocio que tienes" lead="Cada sector necesita cosas distintas. Partimos de lo que tus clientes buscan.">
      <ul role="list" className="sector-grid">
        {sectors.map((s) => (
          <li key={s.id} className="sector-card">
            <s.icon className="sector-card__icon" size={26} aria-hidden="true" />
            <h3>{s.name}</h3>
            <p>{s.text}</p>
            <ul role="list" aria-label="Necesidades habituales">{s.needs.map((n) => <li key={n}>{n}</li>)}</ul>
            <div className="sector-card__links">
              <Link to={`/servicios/${s.serviceSlug}`} className="text-link">Servicio recomendado</Link>
              {s.templateId && <Link to={`/plantillas/${s.templateId}`} className="text-link text-link--muted"><LayoutTemplate size={14} aria-hidden="true" /> Ver plantilla</Link>}
            </div>
          </li>
        ))}
      </ul>
    </SectionWrapper>
  )
}
