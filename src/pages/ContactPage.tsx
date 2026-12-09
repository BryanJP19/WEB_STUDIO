import { Seo } from '@/seo/Seo'
import { breadcrumbSchema, organizationSchema } from '@/seo/schema'
import { Breadcrumbs, Container } from '@/components/layout'
import { SiteContact } from '@/features/site/SiteContact'
import { FAQ } from '@/components/sections'
import { faqs } from '@/data/content'

const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Contacto', path: '/contacto' }]

export default function ContactPage() {
  return (
    <>
      <Seo title="Contacto" description="Escríbenos por WhatsApp o desde el formulario para cotizar tu página web, tienda online o sistema en República Dominicana." path="/contacto" jsonLd={[organizationSchema(), breadcrumbSchema(crumbs)]} />
      <div style={{ paddingTop: 'calc(var(--nav-height) + var(--space-8))', background: 'var(--color-surface)' }}>
        <Container><Breadcrumbs items={crumbs} /></Container>
      </div>
      <SiteContact headingLevel={1} />
      <FAQ title="Antes de escribirnos" items={faqs.slice(0, 4)} />
    </>
  )
}
