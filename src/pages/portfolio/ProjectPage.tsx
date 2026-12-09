import { Link, useParams } from 'react-router'
import { ArrowUpRight, Check } from 'lucide-react'
import { Seo } from '@/seo/Seo'
import { breadcrumbSchema, creativeWorkSchema } from '@/seo/schema'
import { Container, PageHeader, SectionWrapper } from '@/components/layout'
import { Badge, Button } from '@/components/ui'
import { ProjectCard } from '@/components/business'
import { SiteCTA } from '@/features/site/SiteCTA'
import { getProject, projects } from '@/data/projects'
import { getService } from '@/data/services'
import { waLink } from '@/services/whatsapp'
import NotFoundPage from '../NotFoundPage'
import './portfolio.css'

export default function ProjectPage() {
  const { slug = '' } = useParams()
  const project = getProject(slug)
  if (!project) return <NotFoundPage />

  const path = `/portafolio/${project.slug}`
  const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Portafolio', path: '/portafolio' }, { name: project.name, path }]
  const service = getService(project.serviceSlug)
  const others = projects.filter((p) => p.slug !== project.slug)
  const small = project.image.replace('.webp', '-640.webp')

  return (
    <>
      <Seo
        title={`${project.name}: ${project.type.toLowerCase()}`}
        description={project.summary}
        path={path}
        image={project.image}
        type="article"
        jsonLd={[creativeWorkSchema({ name: project.name, description: project.summary, path, url: project.url, image: project.image }), breadcrumbSchema(crumbs)]}
      />
      <PageHeader
        breadcrumbs={crumbs}
        eyebrow={project.sector}
        title={project.name}
        lead={project.summary}
        actions={
          <>
            <Button href={project.url} size="lg" iconRight={<ArrowUpRight size={18} />}>Ver sitio en vivo</Button>
            {project.repo && <Button href={project.repo} variant="outline" size="lg">Código en GitHub</Button>}
          </>
        }
      />
      <section className="project-shot" aria-label="Captura del proyecto">
        <Container>
          <figure>
            <div className="project-shot__frame">
              <span className="browser-bar"><i /><i /><i /><em>{new URL(project.url).host}</em></span>
              <img src={project.image} srcSet={`${small} 640w, ${project.image} 1200w`} sizes="(min-width: 1200px) 1180px, 100vw" width={project.imageWidth} height={project.imageHeight} alt={`Captura de la página de inicio de ${project.name}`} {...{ fetchpriority: 'high' } as Record<string, string>} />
            </div>
            <figcaption>Captura de la página publicada en {new URL(project.url).host}</figcaption>
          </figure>
        </Container>
      </section>

      <SectionWrapper title="El proyecto">
        <div className="project-detail">
          <div className="prose">{project.description.map((d) => <p key={d}>{d}</p>)}</div>
          <aside className="project-facts" aria-label="Ficha técnica">
            <dl>
              <div><dt>Tipo</dt><dd>{project.type}</dd></div>
              <div><dt>Sector</dt><dd>{project.sector}</dd></div>
              {service && <div><dt>Servicio</dt><dd><Link to={`/servicios/${service.slug}`} className="text-link">{service.name}</Link></dd></div>}
              <div><dt>Tecnologías</dt><dd className="cluster" style={{ ['--cluster-gap' as string]: 'var(--space-2)' }}>{project.stack.map((s) => <Badge key={s}>{s}</Badge>)}</dd></div>
            </dl>
          </aside>
        </div>
      </SectionWrapper>

      <SectionWrapper tone="alt" title="Funcionalidades entregadas">
        <ul role="list" className="feature-checks">
          {project.features.map((f) => <li key={f}><Check size={20} aria-hidden="true" /> {f}</li>)}
        </ul>
        <div className="mt-8 cluster">
          <Button href={waLink(`Hola Bryan, vi el proyecto ${project.name} y quiero una página web similar para mi negocio.`)} data-origen={`portafolio-${project.slug}`} variant="whatsapp">Quiero una web como esta</Button>
          <Button to="/solicitar-cotizacion" variant="secondary">Calcular cotización</Button>
        </div>
      </SectionWrapper>

      <SectionWrapper title="Otros proyectos">
        <ul role="list" className="portfolio-grid">
          {others.map((p) => (
            <li key={p.slug} style={{ display: 'grid' }}>
              <ProjectCard name={p.name} type={p.type} summary={p.summary} image={p.image} imageWidth={p.imageWidth} imageHeight={p.imageHeight} to={`/portafolio/${p.slug}`} liveUrl={p.url} />
            </li>
          ))}
        </ul>
      </SectionWrapper>
      <SiteCTA origin={`cta-proyecto-${project.slug}`} />
    </>
  )
}
