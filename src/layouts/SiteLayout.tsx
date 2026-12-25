import { lazy } from 'react'
import { Link, Outlet } from 'react-router'
import { Mail, MessageCircle } from 'lucide-react'
import { Footer, Logo, Navbar, PageLayout, ScrollManager } from '@/components/layout'
import { WhatsAppButton } from '@/components/business'
import { site } from '@/config/site'
import { navigation } from '@/data/content'
import { services } from '@/data/services'
import { projects } from '@/data/projects'
import { waLink } from '@/services/whatsapp'
import { ClientOnly } from '@/components/ClientOnly'
import { LanguageProvider } from '@/i18n/LanguageProvider'
import { LanguageSelect } from '@/i18n/LanguageSelect'

const AiChatLauncher = lazy(() => import('@/features/ai/AiChatLauncher').then((m) => ({ default: m.AiChatLauncher })))

const brand = { name: 'Bryan Jiménez', accent: '| Web Studio' }

/** Layout público: navegación, pie, botón flotante de WhatsApp y asistente de IA (si está encendido) */
export function SiteLayout() {
  return (
    <LanguageProvider>
    <PageLayout
      header={<Navbar brand={brand} items={navigation} cta={{ label: 'Solicitar cotización', to: '/solicitar-cotizacion' }} tools={<LanguageSelect />} />}
      footer={
        <Footer
          brand={<Logo name={brand.name} accent={brand.accent} />}
          description="Diseño web, tiendas online y sistemas a medida para negocios en República Dominicana."
          contact={
            <ul role="list" className="stack" style={{ ['--stack-gap' as string]: 'var(--space-2)' }}>
              <li><a href={waLink('Hola Bryan, quiero información sobre una página web.')} target="_blank" rel="noopener noreferrer" data-origen="footer" className="cluster"><MessageCircle size={16} aria-hidden="true" /> WhatsApp {site.phoneDisplay}</a></li>
              {site.email && <li><a href={`mailto:${site.email}`} className="cluster"><Mail size={16} aria-hidden="true" /> {site.email}</a></li>}
            </ul>
          }
          columns={[
            { title: 'Servicios', links: services.map((s) => ({ label: s.shortName, to: `/servicios/${s.slug}` })) },
            {
              title: 'Estudio',
              links: [
                { label: 'Portafolio', to: '/portafolio' },
                ...projects.map((p) => ({ label: p.name, to: `/portafolio/${p.slug}` })),
                { label: 'Plantillas', to: '/plantillas' },
                { label: 'Nosotros', to: '/nosotros' },
              ],
            },
            {
              title: 'Contacto',
              links: [
                { label: 'Solicitar cotización', to: '/solicitar-cotizacion' },
                { label: 'Contacto', to: '/contacto' },
                { label: 'Precios', to: '/#precios' },
                ...site.socials.map((s) => ({ label: s.label, to: s.url, external: true })),
              ],
            },
          ]}
          copyright={`© ${new Date().getFullYear()} ${site.name}. República Dominicana.`}
          bottom={
            <ul role="list" className="cluster" style={{ ['--cluster-gap' as string]: 'var(--space-5)' }}>
              <li><Link to="/politica-de-privacidad">Privacidad</Link></li>
              <li><Link to="/terminos-y-condiciones">Términos</Link></li>
              <li><a href="/admin" rel="nofollow" className="footer__private">Acceso</a></li>
            </ul>
          }
        />
      }
      floating={<>
        <WhatsAppButton phone={site.whatsapp} message="Hola Bryan, quiero información sobre una página web." />
        <ClientOnly fallback={null}><AiChatLauncher /></ClientOnly>
      </>}
    >
      <ScrollManager />
      <Outlet />
    </PageLayout>
    </LanguageProvider>
  )
}
