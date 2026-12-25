import type { ReactNode } from 'react'
import { Seo } from '@/seo/Seo'
import { PageHeader, SectionWrapper } from '@/components/layout'
import { googleTranslateUrl, useLanguage } from '@/i18n/language'
import { site } from '@/config/site'

/** Plantilla común para textos legales */
export function LegalPage({ title, description, path, updated, children }: { title: string; description: string; path: string; updated: string; children: ReactNode }) {
  const { lang } = useLanguage()
  return (
    <>
      <Seo title={title} description={description} path={path} />
      <PageHeader breadcrumbs={[{ name: 'Inicio', path: '/' }, { name: title, path }]} title={title} lead={`Última actualización: ${updated}`} />
      <SectionWrapper narrow>
        {/* El texto legal vigente es el español: no se traduce aquí, se ofrece una traducción automática */}
        {lang !== 'es' && (
          <p className="text-muted" style={{ marginBottom: 'var(--space-8)' }}>
            Esta página legal está en español. <a className="text-link" href={googleTranslateUrl(`${site.url}${path}`, lang)} target="_blank" rel="noopener noreferrer">Leerla con Google Traductor</a>
          </p>
        )}
        <div className="prose" data-i18n-skip="">{children}</div>
      </SectionWrapper>
    </>
  )
}
