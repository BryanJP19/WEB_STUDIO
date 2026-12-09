import type { ReactNode } from 'react'
import { Container } from './Container'
import { Breadcrumbs, type Crumb } from './Breadcrumbs'
import './layout.css'

/** Cabecera de páginas internas: migas, título H1, entradilla y acciones */
export function PageHeader({ title, lead, eyebrow, breadcrumbs, actions, children }: { title: ReactNode; lead?: ReactNode; eyebrow?: string; breadcrumbs?: Crumb[]; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-header">
      <Container>
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-header__title">{title}</h1>
        {lead && <p className="page-header__lead">{lead}</p>}
        {actions && <div className="page-header__actions">{actions}</div>}
        {children}
      </Container>
    </header>
  )
}
