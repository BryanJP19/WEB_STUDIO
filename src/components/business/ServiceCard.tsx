import { Link } from 'react-router'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import './business.css'

interface ServiceCardProps {
  icon: LucideIcon
  title: string
  text: string
  to?: string
  linkLabel?: string
  tags?: string[]
}

export function ServiceCard({ icon: Icon, title, text, to, linkLabel = 'Ver servicio', tags }: ServiceCardProps) {
  return (
    <article className="service-card">
      <span className="service-card__icon"><Icon size={24} aria-hidden="true" /></span>
      <h3 className="service-card__title">{to ? <Link to={to} className="stretched">{title}</Link> : title}</h3>
      <p>{text}</p>
      {tags && <ul role="list" className="tag-list">{tags.map((t) => <li key={t}>{t}</li>)}</ul>}
      {to && <span className="service-card__more" aria-hidden="true">{linkLabel} <ArrowRight size={16} /></span>}
    </article>
  )
}
