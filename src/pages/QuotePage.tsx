import { useSearchParams } from 'react-router'
import { Seo } from '@/seo/Seo'
import { breadcrumbSchema } from '@/seo/schema'
import { PageHeader, SectionWrapper } from '@/components/layout'
import { QuoteCalculator } from '@/features/quote/QuoteCalculator'
import { pricingDisclaimer } from '@/config/pricing'

const crumbs = [{ name: 'Inicio', path: '/' }, { name: 'Solicitar cotización', path: '/solicitar-cotizacion' }]

export default function QuotePage() {
  const [params] = useSearchParams()
  return (
    <>
      <Seo title="Cotizador de páginas web en República Dominicana" description="Calcula en dos minutos un presupuesto preliminar en RD$ para tu página web, tienda online o sistema web, y envía tu solicitud." path="/solicitar-cotizacion" jsonLd={[breadcrumbSchema(crumbs)]} />
      <PageHeader breadcrumbs={crumbs} eyebrow="Cotizador" title="Calcula tu presupuesto" lead="Elige el tipo de proyecto y las funciones que necesitas. Verás un estimado al instante y podrás enviarnos la solicitud." />
      <SectionWrapper>
        <QuoteCalculator initialPackage={params.get('paquete')} initialService={params.get('servicio')} />
        <p className="pricing__note">{pricingDisclaimer}</p>
      </SectionWrapper>
    </>
  )
}
