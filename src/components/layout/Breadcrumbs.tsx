import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import './layout.css'

export interface Crumb { name: string; path: string }

/** Migas de pan. El último elemento es la página actual. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Migas de pan" className="breadcrumbs">
      <ol role="list">
        {items.map((c, i) => {
          const last = i === items.length - 1
          return (
            <li key={c.path}>
              {last ? <span aria-current="page">{c.name}</span> : <Link to={c.path}>{c.name}</Link>}
              {!last && <ChevronRight size={14} aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
