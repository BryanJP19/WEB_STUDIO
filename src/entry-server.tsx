// Render en el build (scripts/prerender.ts): genera el HTML y el <head> de cada ruta pública
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import App from './App'
import { SeoCollectorContext } from './seo/Seo'
import { buildHead, type SeoData } from './seo/head'
import { prerenderPaths } from './routes/paths'
import { site } from './config/site'

export { prerenderPaths, site }

export function render(url: string) {
  let seo: SeoData | null = null
  const html = renderToString(
    <SeoCollectorContext.Provider value={(s) => { seo = s }}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </SeoCollectorContext.Provider>,
  )
  if (!seo) throw new Error(`La ruta ${url} no declara <Seo>`)
  return { html, head: buildHead(seo), seo: seo as SeoData }
}
