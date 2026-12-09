import { Link } from 'react-router'
import type { ReactNode } from 'react'
import { Container } from './Container'
import './layout.css'

export interface FooterColumn { title: string; links: { label: string; to: string; external?: boolean }[] }

interface FooterProps {
  brand: ReactNode
  description?: string
  columns: FooterColumn[]
  contact?: ReactNode
  bottom?: ReactNode
  copyright: string
}

/** Pie de página configurable por columnas */
export function Footer({ brand, description, columns, contact, bottom, copyright }: FooterProps) {
  return (
    <footer className="footer">
      <Container>
        <div className="footer__grid">
          <div className="footer__brand">
            {brand}
            {description && <p>{description}</p>}
            {contact}
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title} className="footer__col">
              <h2 className="footer__title">{col.title}</h2>
              <ul role="list">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external
                      ? <a href={l.to} target="_blank" rel="noopener noreferrer">{l.label}</a>
                      : <Link to={l.to}>{l.label}</Link>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="footer__bottom">
          <p>{copyright}</p>
          {bottom}
        </div>
      </Container>
    </footer>
  )
}
