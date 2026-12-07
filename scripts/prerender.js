// Inserta el HTML de la página en dist/index.html para que Google y las vistas previas
// vean todo el contenido sin ejecutar JavaScript. Se ejecuta después de `vite build`.
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const dist = resolve('dist/index.html')
const ssrDir = resolve('dist-ssr')
const { render } = await import(pathToFileURL(resolve(ssrDir, 'entry-server.js')).href)

const html = readFileSync(dist, 'utf8')
if (!html.includes('<!--app-html-->')) throw new Error('Falta <!--app-html--> en index.html')
writeFileSync(dist, html.replace('<!--app-html-->', render()))
rmSync(ssrDir, { recursive: true, force: true })
console.log('✓ HTML prerenderizado en dist/index.html')
