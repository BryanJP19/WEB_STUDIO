import { Seo } from '@/seo/Seo'
import { breadcrumbSchema } from '@/seo/schema'
import { PageHeader, SectionWrapper } from '@/components/layout'
import { About, Features } from '@/components/sections'
import { Button } from '@/components/ui'
import { SiteCTA } from '@/features/site/SiteCTA'
import { differentiators, processSteps, technologies } from '@/data/content'
import { site } from '@/config/site'

const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Nosotros', path: '/nosotros' }]

export default function AboutPage() {
  return (
    <>
      <Seo title="Nosotros: quién está detrás de Web Studio" description="Bryan Jiménez | Web Studio: desarrollo web y sistemas a medida para negocios en República Dominicana. Atención directa, procesos claros y tecnología moderna." path="/nosotros" jsonLd={[breadcrumbSchema(crumbs)]} />
      <PageHeader breadcrumbs={crumbs} eyebrow="Nosotros" title="Tecnología al servicio de los negocios dominicanos" lead={`${site.name} diseña, desarrolla, publica y mantiene sitios web y sistemas para pequeñas y medianas empresas.`} />
      <About
        title="Nuestra misión"
        paragraphs={[
          'Muchos negocios en República Dominicana venden por WhatsApp e Instagram, pero no tienen una página propia que transmita confianza, aparezca en Google y organice sus solicitudes.',
          'Nuestra misión es cerrar esa brecha con soluciones a la medida del tamaño de cada negocio: desde una landing de pocos días hasta un sistema web que ordena citas, pedidos o clientes.',
          'Trabajamos con atención directa de Bryan Jiménez, el desarrollador de cada proyecto, sin intermediarios.',
        ]}
        points={['Propuestas y precios por escrito', 'Código propio y documentado', 'Acompañamiento después de publicar']}
      />
      <Features tone="alt" title="Principios de trabajo" items={differentiators} />
      <Features numbered title="Nuestro proceso" items={processSteps} />
      <SectionWrapper tone="alt" title="Tecnologías que usamos">
        <ul role="list" className="cluster">{technologies.map((t) => <li key={t.name} className="badge" style={{ fontSize: 'var(--text-sm)', padding: '0.4rem 0.9rem' }}>{t.name}</li>)}</ul>
        <div className="mt-8"><Button to="/portafolio" variant="secondary">Ver proyectos realizados</Button></div>
      </SectionWrapper>
      <SiteCTA origin="cta-nosotros" />
    </>
  )
}
