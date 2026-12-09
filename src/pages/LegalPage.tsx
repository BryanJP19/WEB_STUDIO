import type { ReactNode } from 'react'
import { Seo } from '@/seo/Seo'
import { PageHeader, SectionWrapper } from '@/components/layout'

/** Plantilla común para textos legales */
export function LegalPage({ title, description, path, updated, children }: { title: string; description: string; path: string; updated: string; children: ReactNode }) {
  return (
    <>
      <Seo title={title} description={description} path={path} />
      <PageHeader breadcrumbs={[{ name: 'Inicio', path: '/' }, { name: title, path }]} title={title} lead={`Última actualización: ${updated}`} />
      <SectionWrapper narrow><div className="prose">{children}</div></SectionWrapper>
    </>
  )
}
