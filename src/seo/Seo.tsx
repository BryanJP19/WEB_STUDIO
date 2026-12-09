import { createContext, useContext, useEffect } from 'react'
import { applyHead, type SeoData } from './head'

/** En el prerender, el servidor pasa un colector; en el navegador es null */
export const SeoCollectorContext = createContext<((seo: SeoData) => void) | null>(null)

/** Declara el SEO de la página. Úsalo una vez por página. */
export function Seo(props: SeoData) {
  const collect = useContext(SeoCollectorContext)
  if (collect) collect(props)
  const key = JSON.stringify(props)
  useEffect(() => { applyHead(JSON.parse(key) as SeoData) }, [key])
  return null
}
