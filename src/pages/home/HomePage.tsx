import { ArrowRight } from 'lucide-react'
import { Seo } from '@/seo/Seo'
import { faqSchema, organizationSchema, websiteSchema } from '@/seo/schema'
import { FAQ, Features, Hero, Portfolio, Services, Testimonials } from '@/components/sections'
import { Button } from '@/components/ui'
import { PackagesSection } from '@/features/site/PricingSections'
import { SiteContact } from '@/features/site/SiteContact'
import { site } from '@/config/site'
import { packages } from '@/config/pricing'
import { services } from '@/data/services'
import { projects } from '@/data/projects'
import { faqs, processSteps, testimonials } from '@/data/content'
import { waLink } from '@/services/whatsapp'
import { formatDOP } from '@/utils/format'
import { HeroVisual } from './HeroVisual'
import './home.css'

export default function HomePage() {
  return (
    <>
      <Seo
        title="Diseño de páginas web y sistemas en República Dominicana"
        description={site.description}
        path="/"
        jsonLd={[organizationSchema(), websiteSchema(), faqSchema(faqs)]}
      />

      <Hero
        eyebrow="Web Studio · República Dominicana"
        title={<>Páginas web y sistemas que <em>hacen crecer</em> tu negocio.</>}
        lead="Diseñamos y desarrollamos sitios web, tiendas online y sistemas a medida para negocios dominicanos: rápidos, visibles en Google y conectados a WhatsApp."
        actions={
          <>
            <Button to="/solicitar-cotizacion" size="lg" iconRight={<ArrowRight size={18} />}>Calcular mi cotización</Button>
            <Button href={waLink('Hola Bryan, quiero información para tener una página web para mi negocio.')} data-origen="hero" variant="outline" size="lg">Escribir por WhatsApp</Button>
          </>
        }
        highlights={[`Desde ${formatDOP(packages[0]!.price)}`, 'Precios en RD$', 'Entrega desde 3 días hábiles']}
        media={<HeroVisual />}
      />

      <Portfolio
        id="portafolio"
        eyebrow="Portafolio"
        title="Proyectos reales, publicados y funcionando"
        lead="Míralos en vivo y revisa cómo se resolvió cada caso."
        projects={projects}
        actions={<Button to="/portafolio" variant="secondary">Ver portafolio completo</Button>}
      />

      <Services
        id="servicios"
        tone="alt"
        eyebrow="Servicios"
        title="Todo lo que tu negocio necesita en la web"
        lead="Desde una landing para empezar hasta sistemas que organizan tu operación."
        actions={<Button to="/servicios" variant="secondary">Ver todos los servicios</Button>}
        items={services.map((s) => ({ icon: s.icon, title: s.name, text: s.summary, to: `/servicios/${s.slug}` }))}
      />

      <Testimonials id="testimonios" eyebrow="Testimonios" title="Lo que dicen nuestros clientes" items={testimonials} />

      <PackagesSection tone="dark" />

      <Features id="proceso" tone="alt" numbered eyebrow="Metodología" title="Cómo trabajamos" lead="Un proceso claro, con avances que puedes revisar en cada etapa." items={processSteps} />

      <FAQ id="faq" eyebrow="Preguntas frecuentes" title="Resolvemos tus dudas" items={faqs} />

      <SiteContact />
    </>
  )
}
