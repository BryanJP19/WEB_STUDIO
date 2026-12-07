// Genera las imágenes de Instagram (1080×1350, formato 4:5) en instagram/img/.
// Uso: node instagram/render.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright') // instalado globalmente
import { readFileSync, mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { posts } from './posts.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const out = join(here, 'img')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const b64 = (p) => readFileSync(p).toString('base64')
const fontDir = join(root, 'node_modules/@fontsource/plus-jakarta-sans/files')
const font = (w) =>
  `@font-face{font-family:PJ;font-weight:${w};src:url(data:font/woff2;base64,${b64(join(fontDir, `plus-jakarta-sans-latin-${w}-normal.woff2`))}) format('woff2')}`

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const css = `
${font(400)}${font(600)}${font(800)}
*{box-sizing:border-box;margin:0}
html,body{width:1080px;height:1350px}
body{font-family:PJ,sans-serif;color:#f8fafc;background:#0b1120;position:relative;overflow:hidden}
.glow{position:absolute;inset:0;background:
  radial-gradient(700px 620px at 92% 4%,rgba(56,189,248,.32),transparent 70%),
  radial-gradient(600px 520px at 0% 100%,rgba(2,132,199,.28),transparent 70%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:72px 72px;mask-image:linear-gradient(180deg,#000,transparent 85%)}
.wrap{position:absolute;inset:0;padding:84px 88px;display:flex;flex-direction:column}
header,footer{display:flex;justify-content:space-between;align-items:center;font-size:26px;color:#94a3b8;font-weight:600}
.brand{display:flex;align-items:center;gap:16px;color:#f8fafc}
.mark{width:54px;height:54px;border-radius:14px;background:linear-gradient(135deg,#0284c7,#38bdf8);display:grid;place-items:center;font-weight:800;font-size:22px;color:#0b1120;box-shadow:0 0 30px rgba(56,189,248,.45)}
main{flex:1;display:flex;flex-direction:column;justify-content:center;gap:36px}
.kicker{display:inline-block;align-self:flex-start;font-size:28px;font-weight:600;color:#38bdf8;padding:12px 26px;border:2px solid rgba(56,189,248,.5);border-radius:999px;background:rgba(14,165,233,.08)}
h1{font-size:96px;line-height:1.04;font-weight:800;letter-spacing:-.02em;text-wrap:balance}
h1.m{font-size:78px}
h2{font-size:68px;line-height:1.08;font-weight:800;letter-spacing:-.015em;text-wrap:balance}
.sub{font-size:38px;line-height:1.35;color:#cbd5e1;max-width:860px}
ul{list-style:none;padding:0;display:flex;flex-direction:column;gap:26px}
li{display:flex;gap:26px;align-items:center;font-size:42px;font-weight:600;padding:30px 34px;border-radius:24px;background:rgba(30,41,59,.72);border:1px solid rgba(255,255,255,.08)}
li i{flex:none;width:54px;height:54px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:28px;font-weight:800;color:#0b1120;background:linear-gradient(135deg,#0284c7,#38bdf8)}
.card{border-radius:36px;padding:56px;background:rgba(30,41,59,.82);border:1px solid rgba(56,189,248,.35);box-shadow:0 0 60px rgba(56,189,248,.18)}
.pname{display:flex;justify-content:space-between;align-items:center;font-size:44px;font-weight:800}
.badge{font-size:24px;font-weight:800;color:#0b1120;background:#38bdf8;padding:10px 22px;border-radius:999px}
.price{font-size:92px;font-weight:800;margin:22px 0 34px;background:linear-gradient(135deg,#7dd3fc,#38bdf8);-webkit-background-clip:text;color:transparent;line-height:1.05}
.price.s{font-size:70px}
.card ul{gap:18px}.card li{background:none;border:0;padding:0;font-size:36px;font-weight:400;color:#e2e8f0}
.card li i{width:40px;height:40px;font-size:22px}
.browser{border-radius:26px;overflow:hidden;border:1px solid rgba(255,255,255,.14);box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 60px rgba(56,189,248,.2);background:#1e293b}
.bar{height:54px;display:flex;align-items:center;gap:12px;padding:0 22px;background:#1e293b}
.bar b{width:16px;height:16px;border-radius:50%;background:#475569}
.browser img{display:block;width:100%;height:620px;object-fit:cover;object-position:top}
.ctaBox{display:flex;flex-direction:column;gap:28px}
.wa{display:flex;align-items:center;gap:26px;align-self:flex-start;font-size:50px;font-weight:800;padding:30px 44px;border-radius:999px;background:linear-gradient(135deg,#0284c7,#38bdf8);color:#0b1120;box-shadow:0 0 50px rgba(56,189,248,.45)}
.site{font-size:34px;color:#94a3b8}
.steps{display:grid;grid-template-columns:1fr 1fr;gap:26px}
.step{padding:40px 36px;border-radius:28px;background:rgba(30,41,59,.8);border:1px solid rgba(255,255,255,.08);min-height:250px;display:flex;flex-direction:column;justify-content:space-between}
.step span{font-size:72px;font-weight:800;color:#38bdf8;line-height:1}
.step p{font-size:38px;font-weight:600;line-height:1.2}
.spark{position:absolute;border-radius:50%;background:#e0f2fe;box-shadow:0 0 18px 6px rgba(186,230,253,.7)}
.festive h1{font-size:118px}
`

const waIcon = `<svg width="56" height="56" viewBox="0 0 24 24" fill="#0b1120" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>`

const check = (i, c) => `<i>${c ? '✓' : i + 1}</i>`
const listHtml = (items, c) => `<ul>${items.map((t, i) => `<li>${check(i, c)}<span>${esc(t)}</span></li>`).join('')}</ul>`

function body(s) {
  switch (s.k) {
    case 'cover':
      return `<span class="kicker">${esc(s.kicker)}</span><h1>${esc(s.title)}</h1><p class="sub">${esc(s.sub)}</p>`
    case 'big':
      return `${s.kicker ? `<span class="kicker">${esc(s.kicker)}</span>` : ''}<h1 class="${s.festive ? '' : 'm'}">${esc(s.title)}</h1>${s.sub ? `<p class="sub">${esc(s.sub)}</p>` : ''}`
    case 'list':
      return `<h2>${esc(s.title)}</h2>${listHtml(s.items, true)}`
    case 'price':
      return `<div class="card"><div class="pname">${esc(s.name)}${s.badge ? `<span class="badge">${esc(s.badge)}</span>` : ''}</div>
        <div class="price ${s.price.length > 12 ? 's' : ''}">${esc(s.price)}</div>${listHtml(s.items, true)}</div>`
    case 'shot': {
      const img = b64(join(root, 'public', s.img))
      return `<div class="browser"><div class="bar"><b></b><b></b><b></b></div><img src="data:image/webp;base64,${img}" alt=""></div>
        <h2 style="font-size:56px">${esc(s.title)}</h2><p class="sub" style="font-size:34px">${esc(s.text)}</p>`
    }
    case 'steps':
      return `<h2>${esc(s.title)}</h2><div class="steps">${s.items.map((t, i) => `<div class="step"><span>${i + 1}</span><p>${esc(t)}</p></div>`).join('')}</div>`
    case 'cta':
      return `<div class="ctaBox"><span class="kicker">Hablemos</span><h1 class="m">${esc(s.title)}</h1><p class="sub">${esc(s.text)}</p>
        <div class="wa">${waIcon}809-405-0662</div><p class="site">web-studio-pied-six.vercel.app</p></div>`
  }
}

function sparks(seed) {
  let x = seed * 9301 + 49297, out = ''
  const r = () => ((x = (x * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 26; i++) {
    const size = 3 + r() * 7
    out += `<span class="spark" style="left:${r() * 1080}px;top:${r() * 1350}px;width:${size}px;height:${size}px;opacity:${0.35 + r() * 0.6}"></span>`
  }
  return out
}

function page(post, s, i, n) {
  const counter = n > 1 ? `${i + 1}/${n}` : post.format
  const foot = n > 1 && i < n - 1 ? 'Desliza →' : 'Bryan Jiménez'
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head>
  <body class="${s.festive ? 'festive' : ''}"><div class="glow"></div><div class="grid"></div>${s.festive ? sparks(Number(post.id)) : ''}
  <div class="wrap"><header><div class="brand"><div class="mark">BJ</div>Web Studio</div><span>${counter}</span></header>
  <main>${body(s)}</main>
  <footer><span>Páginas web para negocios en RD</span><span>${foot}</span></footer></div></body></html>`
}

const browser = await chromium.launch()
const tab = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 })
let count = 0
for (const post of posts) {
  for (const [i, s] of post.slides.entries()) {
    await tab.setContent(page(post, s, i, post.slides.length), { waitUntil: 'load' })
    await tab.evaluate(() => document.fonts.ready)
    const name = `${post.id}-${post.date}-${i + 1}.jpg`
    await tab.screenshot({ path: join(out, name), type: "jpeg", quality: 92 })
    count++
  }
}
await browser.close()
console.log(`${count} imágenes en ${out}`)
