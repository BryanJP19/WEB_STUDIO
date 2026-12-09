import { Link } from 'react-router'
import './layout.css'

/** Logotipo textual. Recibe el nombre por props para poder reutilizarse en otros proyectos. */
export function Logo({ name, accent, to = '/' }: { name: string; accent?: string; to?: string }) {
  return (
    <Link to={to} className="logo" aria-label={`${name}${accent ? ` ${accent}` : ''}, ir al inicio`}>
      <span className="logo__mark" aria-hidden="true">{name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
      <span className="logo__text">{name}{accent && <span className="logo__accent"> {accent}</span>}</span>
    </Link>
  )
}
