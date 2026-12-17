import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Loader } from '@/components/ui'
import { SiteLayout } from '@/layouts/SiteLayout'
import HomePage from '@/pages/home/HomePage'
import ServicesPage from '@/pages/services/ServicesPage'
import ServiceDetailPage from '@/pages/services/ServiceDetailPage'
import PortfolioPage from '@/pages/portfolio/PortfolioPage'
import ProjectPage from '@/pages/portfolio/ProjectPage'
import AboutPage from '@/pages/AboutPage'
import ContactPage from '@/pages/ContactPage'
import QuotePage from '@/pages/QuotePage'
import PrivacyPage from '@/pages/PrivacyPage'
import TermsPage from '@/pages/TermsPage'
import TemplatesPage from '@/pages/templates/TemplatesPage'
import NotFoundPage from '@/pages/NotFoundPage'

// Se descargan solo al visitarlas: la web pública no carga el panel ni las demos
const TemplateDemoPage = lazy(() => import('@/pages/templates/TemplateDemoPage'))
const AdminApp = lazy(() => import('@/features/admin/AdminApp'))
const PublicQuotePage = lazy(() => import('@/pages/quote/PublicQuotePage'))
const PortalApp = lazy(() => import('@/features/portal/PortalApp'))

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="servicios" element={<ServicesPage />} />
        <Route path="servicios/:slug" element={<ServiceDetailPage />} />
        <Route path="portafolio" element={<PortfolioPage />} />
        <Route path="portafolio/:slug" element={<ProjectPage />} />
        <Route path="nosotros" element={<AboutPage />} />
        <Route path="contacto" element={<ContactPage />} />
        <Route path="solicitar-cotizacion" element={<QuotePage />} />
        <Route path="plantillas" element={<TemplatesPage />} />
        <Route path="politica-de-privacidad" element={<PrivacyPage />} />
        <Route path="terminos-y-condiciones" element={<TermsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="plantillas/:id" element={<Suspense fallback={<Loader fullscreen />}><TemplateDemoPage /></Suspense>} />
      <Route path="cotizacion/:token" element={<Suspense fallback={<Loader fullscreen label="Cargando cotización…" />}><PublicQuotePage /></Suspense>} />
      <Route path="portal/*" element={<Suspense fallback={<Loader fullscreen label="Cargando portal…" />}><PortalApp /></Suspense>} />
      <Route path="admin/*" element={<Suspense fallback={<Loader fullscreen label="Cargando panel…" />}><AdminApp /></Suspense>} />
    </Routes>
  )
}
