import { Seo } from '@/seo/Seo'
import { breadcrumbSchema } from '@/seo/schema'
import { PageHeader } from '@/components/layout'
import { Services } from '@/components/sections'
import { Button } from '@/components/ui'
import { PackagesSection, MaintenanceSection } from '@/features/site/PricingSections'
import { SectorsSection } from '@/features/site/SectorsSection'
import { SiteCTA } from '@/features/site/SiteCTA'
import { services } from '@/data/services'

const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Servicios', path: '/servicios' }]

export default function ServicesPage() {
  return (
    <>
      <Seo
        title="Servicios de diseño web, tiendas online y sistemas en República Dominicana"
        description="Páginas corporativas, landing pages, tiendas online, sistemas web, automatización y mantenimiento para negocios en República Dominicana. Precios en RD$."
        path="/servicios"
        jsonLd={[breadcrumbSchema(crumbs)]}
      />
      <PageHeader
        breadcrumbs={crumbs}
        eyebrow="Servicios"
        title="Soluciones web para cada etapa de tu negocio"
        lead="Empieza con una landing, crece a un sitio corporativo o una tienda, y ordena tu operación con un sistema a medida. Todo con el mismo equipo."
        actions={<Button to="/solicitar-cotizacion" size="lg">Calcular mi cotización</Button>}
      />
      <Services
        title="Elige el servicio que necesitas"
        items={services.map((s) => ({ icon: s.icon, title: s.name, text: s.summary, to: `/servicios/${s.slug}`, tags: s.idealFor.slice(0, 2) }))}
      />
      <SectorsSection />
      <PackagesSection />
      <MaintenanceSection />
      <SiteCTA />
    </>
  )
}
