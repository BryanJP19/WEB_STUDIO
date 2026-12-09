import type { ReactNode } from 'react'
import './layout.css'

/** Esqueleto accesible de página: enlace "saltar al contenido", cabecera, main y pie */
export function PageLayout({ header, footer, children, floating }: { header: ReactNode; footer: ReactNode; children: ReactNode; floating?: ReactNode }) {
  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      {header}
      <main id="contenido" tabIndex={-1} className="main">{children}</main>
      {footer}
      {floating}
    </>
  )
}
