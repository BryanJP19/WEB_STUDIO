import { Plus } from 'lucide-react'
import './business.css'

export interface ProductCardProps {
  name: string
  price: string
  category?: string
  image?: string
  /** Color de fondo de respaldo cuando no hay imagen */
  swatch?: string
  badge?: string
  onAdd?: () => void
  addLabel?: string
}

export function ProductCard({ name, price, category, image, swatch = '#e7e5e4', badge, onAdd, addLabel = 'Añadir' }: ProductCardProps) {
  return (
    <article className="product-card">
      <div className="product-card__media" style={{ background: swatch }}>
        {image ? <img src={image} alt={name} loading="lazy" decoding="async" /> : <span aria-hidden="true">{name.slice(0, 1)}</span>}
        {badge && <span className="product-card__badge">{badge}</span>}
      </div>
      <div className="product-card__body">
        {category && <p className="product-card__cat">{category}</p>}
        <h3>{name}</h3>
        <div className="product-card__foot">
          <strong>{price}</strong>
          {onAdd && <button type="button" className="product-card__add" onClick={onAdd} aria-label={`${addLabel}: ${name}`}><Plus size={18} aria-hidden="true" /></button>}
        </div>
      </div>
    </article>
  )
}
