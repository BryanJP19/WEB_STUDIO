import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import './sections.css'

export interface GalleryItem { src?: string; alt: string; caption?: string; color?: string }

/** Galería en mosaico. Sin `src` muestra un bloque de color con el texto (útil en demos). */
export function Gallery({ items, ...section }: Omit<SectionWrapperProps, 'children'> & { items: GalleryItem[] }) {
  return (
    <SectionWrapper {...section}>
      <ul role="list" className="gallery">
        {items.map((g, i) => (
          <li key={`${g.alt}-${i}`} className="gallery__item" style={{ background: g.color }}>
            {g.src ? <img src={g.src} alt={g.alt} loading="lazy" decoding="async" /> : <span role="img" aria-label={g.alt}>{g.caption ?? g.alt}</span>}
          </li>
        ))}
      </ul>
    </SectionWrapper>
  )
}
