import { Link } from 'react-router'
import { ArrowRight, LayoutTemplate } from 'lucide-react'
import { Seo } from '@/seo/Seo'
import { faqSchema, organizationSchema, websiteSchema } from '@/seo/schema'
import { SectionWrapper } from '@/components/layout'
import { About, FAQ, Features, Hero, Portfolio, Services, Statistics, Testimonials } from '@/components/sections'
import { Button } from '@/components/ui'
import { PackagesSection, MaintenanceSection } from '@/features/site/PricingSections'
import { SiteContact } from '@/features/site/SiteContact'
import { SiteCTA } from '@/features/site/SiteCTA'
import { site } from '@/config/site'
import { packages } from '@/config/pricing'
import { services } from '@/data/services'
import { projects } from '@/data/projects'
import { differentiators, faqs, processSteps, sectors, technologies, testimonials } from '@/data/content'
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

      <Statistics
        label="Datos del estudio"
        items={[
          { value: String(projects.length), label: 'proyectos publicados en el portafolio' },
          { value: String(services.length), label: 'servicios: de landing pages a sistemas' },
          { value: formatDOP(packages[0]!.price), label: 'precio del paquete Starter' },
          { value: '100 %', label: 'sitios adaptados a celular' },
        ]}
      />

      <About
        id="nosotros"
        eyebrow="Presentación"
        title="Un estudio pequeño, con procesos de empresa"
        paragraphs={[
          'Bryan Jiménez | Web Studio nace para que cualquier negocio dominicano pueda tener una presencia digital profesional, sin precios inalcanzables ni tecnicismos.',
          'Trabajamos directamente contigo: sin intermediarios, con una propuesta por escrito, avances que puedes revisar en tu celular y un código moderno que queda documentado.',
        ]}
        points={['Atención directa por WhatsApp', 'Cotización con desglose antes de empezar', 'Tecnologías modernas y sitios rápidos']}
        footer={<Link to="/nosotros" className="text-link">Conoce cómo trabajamos <ArrowRight size={16} aria-hidden="true" /></Link>}
        media={
          <div className="about-card">
            <dl>
              <div><dt>Especialidad</dt><dd>Webs para PyMEs, tiendas online y sistemas web</dd></div>
              <div><dt>Mercado</dt><dd>República Dominicana · clientes internacionales en remoto</dd></div>
              <div><dt>Moneda</dt><dd>Pesos dominicanos (RD$)</dd></div>
              <div><dt>Canal principal</dt><dd>WhatsApp {site.phoneDisplay}</dd></div>
            </dl>
          </div>
        }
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

      <Portfolio
        id="portafolio"
        tone="alt"
        eyebrow="Portafolio"
        title="Proyectos reales, publicados y funcionando"
        lead="Míralos en vivo y revisa cómo se resolvió cada caso."
        projects={projects}
        actions={<Button to="/portafolio" variant="secondary">Ver portafolio completo</Button>}
      />

      <Features id="proceso" numbered eyebrow="Metodología" title="Cómo trabajamos" lead="Un proceso claro, con avances que puedes revisar en cada etapa." items={processSteps} />

      <SectionWrapper id="tecnologias" tone="alt" eyebrow="Tecnologías" title="Herramientas modernas, sin costes innecesarios" lead="Usamos tecnologías probadas con niveles gratuitos generosos, para que tu web no dependa de licencias caras.">
        <ul role="list" className="tech-grid">
          {technologies.map((t) => <li key={t.name}><strong>{t.name}</strong><span>{t.text}</span></li>)}
        </ul>
      </SectionWrapper>

      <Features id="diferenciadores" eyebrow="Por qué elegirnos" title="Lo que nos diferencia" items={differentiators} />

      <Testimonials id="testimonios" eyebrow="Testimonios" title="Lo que dicen nuestros clientes" items={testimonials} />

      <PackagesSection />
      <MaintenanceSection />

      <FAQ id="faq" tone="alt" eyebrow="Preguntas frecuentes" title="Resolvemos tus dudas" items={faqs} />

      <SiteCTA />
      <SiteContact />
    </>
  )
}
