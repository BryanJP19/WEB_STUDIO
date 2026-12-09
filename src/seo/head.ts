import { site } from '@/config/site'
import { env } from '@/config/env'

export interface SeoData {
  /** Título sin el sufijo de marca */
  title: string
  description: string
  /** Ruta canónica, p. ej. "/servicios" */
  path: string
  image?: string
  type?: 'website' | 'article'
  noindex?: boolean
  jsonLd?: Record<string, unknown>[]
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const absoluteUrl = (path: string) => (/^https?:/.test(path) ? path : `${site.url}${path.startsWith('/') ? '' : '/'}${path}`)
export const fullTitle = (title: string) => (title.includes(site.name) ? title : `${title} | ${site.name}`)

/** Etiquetas <head> de una página (se insertan en el prerender y se aplican al navegar) */
export function buildHead(seo: SeoData): string {
  const title = fullTitle(seo.title)
  const url = absoluteUrl(seo.path === '/' ? '/' : seo.path.replace(/\/$/, ''))
  const image = absoluteUrl(seo.image ?? site.ogImage)
  const tags = [
    `<title data-seo>${esc(title)}</title>`,
    `<meta data-seo name="description" content="${esc(seo.description)}">`,
    `<meta data-seo name="robots" content="${seo.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}">`,
    `<meta data-seo property="og:type" content="${seo.type ?? 'website'}">`,
    `<meta data-seo property="og:locale" content="${site.locale}">`,
    `<meta data-seo property="og:site_name" content="${esc(site.name)}">`,
    `<meta data-seo property="og:title" content="${esc(title)}">`,
    `<meta data-seo property="og:description" content="${esc(seo.description)}">`,
    `<meta data-seo property="og:url" content="${esc(url)}">`,
    `<meta data-seo property="og:image" content="${esc(image)}">`,
    `<meta data-seo name="twitter:card" content="summary_large_image">`,
    `<meta data-seo name="twitter:title" content="${esc(title)}">`,
    `<meta data-seo name="twitter:description" content="${esc(seo.description)}">`,
    `<meta data-seo name="twitter:image" content="${esc(image)}">`,
  ]
  // Una página no indexable (404, panel, demos) no declara URL canónica
  if (!seo.noindex) tags.splice(3, 0, `<link data-seo rel="canonical" href="${esc(url)}">`)
  if (env.gscVerification) tags.push(`<meta data-seo name="google-site-verification" content="${esc(env.gscVerification)}">`)
  for (const data of seo.jsonLd ?? []) {
    // "<" escapado para que el JSON nunca cierre la etiqueta <script>
    tags.push(`<script data-seo type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`)
  }
  return tags.join('\n')
}

/** Aplica las etiquetas en el navegador al cambiar de ruta */
export function applyHead(seo: SeoData) {
  if (typeof document === 'undefined') return
  document.head.querySelectorAll('[data-seo]').forEach((el) => el.remove())
  const tpl = document.createElement('template')
  tpl.innerHTML = buildHead(seo)
  document.head.append(tpl.content)
  document.title = fullTitle(seo.title)
}
