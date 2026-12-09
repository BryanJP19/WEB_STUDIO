import { Seo } from '@/seo/Seo'
import { breadcrumbSchema } from '@/seo/schema'
import { PageHeader } from '@/components/layout'
import { Portfolio } from '@/components/sections'
import { SiteCTA } from '@/features/site/SiteCTA'
import { projects } from '@/data/projects'

const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Portafolio', path: '/portafolio' }]

export default function PortfolioPage() {
  return (
    <>
      <Seo
        title="Portafolio de páginas web y sistemas"
        description="Proyectos reales de Bryan Jiménez | Web Studio: JP Art Design, DJ Casper y la clínica odontológica Dra. Mely Santos. Míralos en vivo."
        path="/portafolio"
        jsonLd={[breadcrumbSchema(crumbs)]}
      />
      <PageHeader breadcrumbs={crumbs} eyebrow="Portafolio" title="Proyectos reales, en producción" lead="Cada proyecto está publicado y puedes visitarlo. Aquí explicamos qué necesitaba cada negocio y cómo se resolvió." />
      <Portfolio title="Casos publicados" projects={projects} />
      <SiteCTA title="¿Quieres una web como estas para tu negocio?" origin="cta-portafolio" />
    </>
  )
}
