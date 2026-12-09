import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import './business.css'

interface ProjectCardProps {
  name: string
  type: string
  summary: string
  image: string
  imageWidth: number
  imageHeight: number
  to: string
  liveUrl?: string
  stack?: string[]
  priority?: boolean
  featured?: boolean
}

/** Tarjeta de proyecto con captura responsive (1200 px y versión -640) */
export function ProjectCard({ name, type, summary, image, imageWidth, imageHeight, to, liveUrl, stack, priority, featured }: ProjectCardProps) {
  const small = image.replace(/\.webp$/, '-640.webp')
  return (
    <article className={featured ? 'project-card project-card--featured' : 'project-card'}>
      <Link to={to} className="project-card__media" tabIndex={-1} aria-hidden="true">
        <span className="browser-bar"><i /><i /><i />{liveUrl && <em>{new URL(liveUrl).host}</em>}</span>
        <img src={image} srcSet={`${small} 640w, ${image} 1200w`} sizes="(min-width: 1024px) 580px, 100vw"
             width={imageWidth} height={imageHeight} alt="" loading={priority ? 'eager' : 'lazy'} decoding="async" />
      </Link>
      <div className="project-card__body">
        <p className="project-card__type">{type}</p>
        <h3><Link to={to}>{name}</Link></h3>
        <p className="project-card__summary">{summary}</p>
        {stack && <ul role="list" className="tag-list">{stack.map((t) => <li key={t}>{t}</li>)}</ul>}
        <div className="project-card__actions">
          <Link to={to} className="text-link">Ver caso <ArrowUpRight size={16} aria-hidden="true" /></Link>
          {liveUrl && <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="text-link text-link--muted">Sitio en vivo <ArrowUpRight size={16} aria-hidden="true" /></a>}
        </div>
      </div>
    </article>
  )
}
