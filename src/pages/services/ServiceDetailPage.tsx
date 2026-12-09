import { Link, useParams } from 'react-router'
import { Check, X, ArrowRight } from 'lucide-react'
import { Seo } from '@/seo/Seo'
import { breadcrumbSchema, faqSchema, serviceSchema } from '@/seo/schema'
import { PageHeader, SectionWrapper } from '@/components/layout'
import { FAQ, Features, Portfolio } from '@/components/sections'
import { Button } from '@/components/ui'
import { PackagesSection, MaintenanceSection } from '@/features/site/PricingSections'
import { SiteCTA } from '@/features/site/SiteCTA'
import { getService, services } from '@/data/services'
import { projects } from '@/data/projects'
import { packages } from '@/config/pricing'
import { processSteps } from '@/data/content'
import { waLink } from '@/services/whatsapp'
import NotFoundPage from '../NotFoundPage'
import './services.css'

export default function ServiceDetailPage() {
  const { slug = '' } = useParams()
  const service = getService(slug)
  if (!service) return <NotFoundPage />

  const path = `/servicios/${service.slug}`
  const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Servicios', path: '/servicios' }, { name: service.shortName, path }]
  const related = projects.filter((p) => p.serviceSlug === service.slug)
  const basePrice = packages.find((p) => p.id === service.relatedPackageIds[0])?.price
  const others = services.filter((s) => s.slug !== service.slug)

  return (
    <>
      <Seo
        title={service.seoTitle}
        description={service.seoDescription}
        path={path}
        jsonLd={[serviceSchema({ name: service.name, description: service.seoDescription, path, price: basePrice }), breadcrumbSchema(crumbs), faqSchema(service.faqs)]}
      />
      <PageHeader
        breadcrumbs={crumbs}
        eyebrow={service.name}
        title={service.headline}
        lead={service.intro}
        actions={
          <>
            <Button to={`/solicitar-cotizacion?servicio=${service.slug}`} size="lg">Cotizar este servicio</Button>
            <Button href={waLink(`Hola Bryan, quiero información sobre: ${service.name}.`)} data-origen={`servicio-${service.slug}`} variant="outline" size="lg">Preguntar por WhatsApp</Button>
          </>
        }
      >
        <p className="service-price"><strong>Precio de referencia:</strong> {service.priceNote}</p>
      </PageHeader>

      <Features title="Beneficios para tu negocio" items={service.benefits} />

      <SectionWrapper tone="alt" title="Qué incluye">
        <div className="service-scope">
          <div>
            <h3>Incluido</h3>
            <ul role="list" className="scope-list">{service.includes.map((i) => <li key={i}><Check size={18} aria-hidden="true" /> {i}</li>)}</ul>
          </div>
          <div>
            <h3>Ideal para</h3>
            <ul role="list" className="scope-list">{service.idealFor.map((i) => <li key={i}><ArrowRight size={18} aria-hidden="true" /> {i}</li>)}</ul>
            <h3 className="mt-8">No incluido</h3>
            <ul role="list" className="scope-list scope-list--muted">{service.notIncluded.map((i) => <li key={i}><X size={18} aria-hidden="true" /> {i}</li>)}</ul>
          </div>
        </div>
      </SectionWrapper>

      {service.slug === 'mantenimiento-web'
        ? <MaintenanceSection tone="light" />
        : service.relatedPackageIds.length > 0 && <PackagesSection only={service.relatedPackageIds} />}

      {related.length > 0 && <Portfolio title="Proyectos relacionados" projects={related} />}

      <Features numbered tone="alt" title="Cómo lo hacemos" items={processSteps.slice(0, 6)} />

      <FAQ title={`Preguntas sobre ${service.shortName.toLowerCase()}`} items={service.faqs} />

      <SectionWrapper tone="alt" title="Otros servicios">
        <ul role="list" className="other-services">
          {others.map((s) => (
            <li key={s.slug}><Link to={`/servicios/${s.slug}`}><s.icon size={20} aria-hidden="true" /> {s.name}</Link></li>
          ))}
        </ul>
      </SectionWrapper>

      <SiteCTA origin={`cta-servicio-${service.slug}`} />
    </>
  )
}
