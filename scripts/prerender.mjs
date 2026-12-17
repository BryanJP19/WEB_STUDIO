// Prerender de las rutas públicas tras `vite build`:
//  - dist/<ruta>.html con el HTML y el <head> (SEO) de cada página
//  - dist/404.html (página no encontrada, Vercel la sirve con estado 404)
//  - dist/app.html (contenedor vacío para el panel /admin y las demos de plantillas)
//  - dist/sitemap.xml generado a partir de las rutas
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const dist = resolve('dist')
const ssrDir = resolve('dist-ssr')
const { render, prerenderPaths, site } = await import(pathToFileURL(resolve(ssrDir, 'entry-server.js')).href)

// Precarga de las tipografías del texto (400) y de los títulos (800): mejora el LCP
const fontPreloads = readdirSync(resolve(dist, 'assets'))
  .filter((f) => /plus-jakarta-sans-latin-(400|800)-normal-.*\.woff2$/.test(f))
  .map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin>`)
  .join('\n')

const template = readFileSync(resolve(dist, 'index.html'), 'utf8').replace('<!--app-head-->', `${fontPreloads}\n<!--app-head-->`)
for (const marker of ['<!--app-head-->', '<div id="root"><!--app-html-->']) {
  if (!template.includes(marker)) throw new Error(`Falta ${marker} en index.html`)
}

const write = (file, content) => {
  const out = resolve(dist, file)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, content)
}
const page = (head, html, path = '') =>
  template.replace('<!--app-head-->', head).replace('<div id="root"><!--app-html-->', `<div id="root"${path ? ` data-ssr-path="${path}"` : ''}>${html}`)

// Contenedor vacío (no indexable) para rutas que se dibujan en el navegador
write('app.html', page(`<title>${site.name}</title>\n<meta name="robots" content="noindex, nofollow">`, ''))

for (const path of prerenderPaths) {
  const { html, head } = render(path)
  write(path === '/' ? 'index.html' : `${path.slice(1)}.html`, page(head, html, path))
}
const notFound = render('/404')
write('404.html', page(notFound.head, notFound.html, '/404'))

const today = new Date().toISOString().slice(0, 10)
const urls = prerenderPaths
  .map((p) => `  <url><loc>${site.url}${p === '/' ? '/' : p}</loc><lastmod>${today}</lastmod><priority>${p === '/' ? '1.0' : p.split('/').length > 2 ? '0.7' : '0.8'}</priority></url>`)
  .join('\n')
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /portal\nDisallow: /demo/\nDisallow: /cotizacion/\nDisallow: /plantillas/\nAllow: /plantillas$\n\nSitemap: ${site.url}/sitemap.xml\n`)

rmSync(ssrDir, { recursive: true, force: true })
console.log(`✓ ${prerenderPaths.length} rutas prerenderizadas + 404.html + app.html + sitemap.xml`)
