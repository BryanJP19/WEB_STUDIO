// Lista los textos del sitio que aún no tienen traducción. Uso: npm run build && npm run i18n
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dict = JSON.parse(readFileSync('src/i18n/en.json', 'utf8'))
// Nombres propios y tecnologías: se escriben igual en todos los idiomas
const same = new Set(['BJ', 'Bryan Jiménez', '| Web Studio', 'Starter', 'Business', 'Premium', 'Essential', 'WhatsApp', 'GitHub', 'React', 'TypeScript', 'JavaScript', 'CSS', 'Vite', 'Vitest', 'Lucide', 'Next.js', 'Supabase', 'PostgreSQL', 'Neon (Postgres)', 'Vercel', 'Vercel Blob', 'Desamparados Tours RD', 'JP Art Design', 'DJ Casper', 'Dra. Mely Santos'])
const entities = { '&amp;': '&', '&quot;': '"', '&#x27;': "'", '&lt;': '<', '&gt;': '>' }
const toKey = (t) => t.replace(/&(?:amp|quot|#x27|lt|gt);/g, (e) => entities[e]).trim().replace(/\s+/g, ' ').replace(/\d(?:[\d.,]*\d)?/g, '#')

const missing = new Map()
for (const f of readdirSync('dist', { recursive: true })) {
  // Los textos legales se dejan en español a propósito
  if (!f.endsWith('.html') || /^(demo|app\.html|politica|terminos)/.test(f)) continue
  const html = readFileSync(join('dist', f), 'utf8').split('<div id="root"')[1]?.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<option[\s\S]*?<\/option>/g, '') ?? ''
  const texts = [...html.replace(/^[^>]*>/, '').split(/<[^>]+>/), ...[...html.matchAll(/ (?:aria-label|placeholder|title|alt)="([^"]*)"/g)].map((m) => m[1])]
  for (const t of texts) {
    const k = toKey(t)
    if (/\p{L}{2}/u.test(k) && !(k in dict) && !same.has(k) && !/^[\w./-]+\.(app|com)\b/.test(k) && !/^\+?RD\$#( – RD\$#)?$/.test(k) && k !== 'ES' && k !== 'Idioma / Language') missing.set(k, f)
  }
}
for (const [k, f] of missing) console.log(`${f}: ${k}`)
console.log(missing.size ? `\n${missing.size} textos sin traducir (se muestran en español).` : '✓ Todos los textos están traducidos.')
