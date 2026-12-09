import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { Seo } from '@/seo/Seo'
import { breadcrumbSchema } from '@/seo/schema'
import { PageHeader, SectionWrapper } from '@/components/layout'
import { SiteCTA } from '@/features/site/SiteCTA'
import { templates } from '@/features/templates/registry'
import './templates.css'

const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Plantillas', path: '/plantillas' }]

export default function TemplatesPage() {
  return (
    <>
      <Seo title="Plantillas de páginas web por sector" description="Cinco puntos de partida diseñados para clínicas, restaurantes, barberías, tiendas online y empresas de servicios en República Dominicana. Se adaptan a tu marca." path="/plantillas" jsonLd={[breadcrumbSchema(crumbs)]} />
      <PageHeader breadcrumbs={crumbs} eyebrow="Plantillas" title="Puntos de partida por sector" lead="Cada plantilla responde a lo que necesita su sector. Las adaptamos a tu marca, tus textos y tus fotos: no se entregan tal cual." />
      <SectionWrapper>
        <ul role="list" className="tpl-grid">
          {templates.map((t) => (
            <li key={t.id} className="tpl-card">
              <div className="tpl-card__preview" style={{ background: t.palette[0] }} aria-hidden="true">
                <span style={{ background: t.palette[1] }} />
                <span style={{ background: t.palette[2] }} />
                <span style={{ background: t.palette[2], opacity: 0.6 }} />
              </div>
              <div className="tpl-card__body">
                <p className="project-card__type">{t.sector}</p>
                <h2><Link to={`/plantillas/${t.id}`} className="stretched">{t.name.replace('Template', '')}</Link></h2>
                <p>{t.description}</p>
                <ul role="list" className="tag-list">{t.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
                <span className="text-link" aria-hidden="true">Ver demo <ArrowUpRight size={16} /></span>
              </div>
            </li>
          ))}
        </ul>
        <p className="pricing__note">Las demos usan negocios y datos ficticios con fines ilustrativos. No representan clientes reales.</p>
      </SectionWrapper>
      <SiteCTA title="¿Tu negocio encaja en uno de estos sectores?" origin="cta-plantillas" />
    </>
  )
}
