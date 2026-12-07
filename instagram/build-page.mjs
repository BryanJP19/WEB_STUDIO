// Genera instagram/index.html (calendario visual) y instagram/CALENDARIO.md (textos para copiar).
// Uso: node instagram/build-page.mjs   (después de render.mjs)
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { posts, stories } from './posts.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const img = (p, i) => `img/${p.id}-${p.date}-${i + 1}.jpg`
const weeks = [
  [1, 'Semana 1 · 8 al 13 de diciembre', 'Presentación y confianza: quién eres, qué haces y cuánto cuesta.'],
  [2, 'Semana 2 · 14 al 20 de diciembre', 'Sectores y portafolio: barberías, restaurantes y eventos.'],
  [3, 'Semana 3 · 21 al 27 de diciembre', 'Dudas frecuentes, Nochebuena y planes de mantenimiento.'],
  [4, 'Semana 4 · 28 al 31 de diciembre', 'Educativo y cierre de año: prepara a tus clientes para 2027.'],
]

const card = (p) => `
<article class="post" id="p${p.id}">
  <div class="when"><b>${esc(p.day)}</b><span>${esc(p.time)}</span><em>${esc(p.format)}</em></div>
  <div class="body">
    <p class="goal">${esc(p.goal)}</p>
    <div class="slides" tabindex="0" aria-label="Imágenes del post ${p.id}">
      ${p.slides.map((_, i) => `<img loading="lazy" src="${img(p, i)}" alt="Imagen ${i + 1} de ${p.slides.length}" width="1080" height="1350">`).join('')}
    </div>
    ${p.slides.length > 1 ? `<p class="hint">${p.slides.length} imágenes · desliza para verlas</p>` : ''}
    ${p.reel ? `<details open><summary>Guion del Reel</summary><ol>${p.reel.map((l) => `<li>${esc(l)}</li>`).join('')}</ol><p class="hint">La imagen de arriba es la portada del Reel.</p></details>` : ''}
    <div class="cap">
      <div class="caphead"><span>Texto del post</span><button type="button" data-copy="${p.id}">Copiar texto</button></div>
      <pre id="c${p.id}">${esc(p.caption)}</pre>
    </div>
  </div>
</article>`

const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Calendario Instagram diciembre</title>
<meta name="claude:search" content="Calendario de contenido de Instagram para diciembre de 2026 de un estudio de páginas web en República Dominicana. Cada día muestra la hora sugerida, las imágenes del post o carrusel, el guion de los Reels y el texto listo para copiar. Planificador de redes sociales con ideas de historias por semana.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>
/* VOICE: un planificador de agencia, directo y práctico, en el idioma del cliente.
   IDEA: la agenda de publicaciones: horas colgadas a la izquierda, el post a la derecha.
   PICTURE: las propias piezas del feed, en fila deslizable como en Instagram.
   COLOUR and TYPE: marca Web Studio: azul noche #0b1120, cian #38bdf8; Plus Jakarta Sans.
   LAYOUT: cabecera con resumen, secciones por semana, una fila por post; en móvil todo apilado. */
:root{color-scheme:light dark;--bg:light-dark(#f4f8fc,#0b1120);--card:light-dark(#fff,#131c2e);--ink:light-dark(#0b1120,#f1f5f9);--mut:light-dark(#4b5b70,#94a3b8);--line:light-dark(#dbe4ee,#233047);--acc:light-dark(#0369a1,#38bdf8);--accbg:light-dark(#e0f2fe,#0c2a42)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 'Plus Jakarta Sans',system-ui,sans-serif;overflow-x:clip}
.band{padding:clamp(28px,4vw,64px) max(5vw,16px)}
.wrap{max-width:1240px;margin:0 auto}
header{background:#0b1120;color:#f1f5f9;background-image:radial-gradient(600px 400px at 90% 0,rgba(56,189,248,.3),transparent 70%)}
header .wrap{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:40px;align-items:center}
h1{font-size:clamp(34px,5vw,52px);line-height:1.05;margin:0 0 16px;text-wrap:balance;font-weight:800}
header p{color:#cbd5e1;max-width:60ch;margin:0 0 12px}
.stats{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
.stats span{border:1px solid #2b3b55;border-radius:999px;padding:6px 14px;font-weight:600;font-size:14px;color:#e2e8f0}
.fan{display:flex;justify-content:center;height:330px;position:relative}
.fan img{position:absolute;width:210px;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.5);top:20px}
.fan img:nth-child(1){transform:translateX(-150px) rotate(-8deg)}.fan img:nth-child(2){z-index:2;top:0}.fan img:nth-child(3){transform:translateX(150px) rotate(8deg)}
nav.scroll{display:flex;gap:8px;overflow-x:auto;padding:12px max(5vw,16px);border-bottom:1px solid var(--line);background:var(--bg)}
nav a{flex:none;color:var(--acc);text-decoration:none;font-weight:600;padding:8px 14px;border-radius:999px;background:var(--accbg);font-size:14px}
@media(min-width:900px){nav.scroll{position:sticky;top:0;z-index:5}}
html{scroll-padding-top:72px}
h2{font-size:32px;line-height:1.1;margin:0 0 6px;font-weight:800}
.lead{color:var(--mut);margin:0 0 26px}
.post{display:grid;grid-template-columns:150px minmax(0,1fr);gap:28px;padding:28px 0;border-top:1px solid var(--line)}
.when b{display:block;font-size:30px;line-height:1.1;font-weight:800;white-space:nowrap}
.when span{display:block;color:var(--acc);font-weight:600;white-space:nowrap}
.when em{display:inline-block;margin-top:8px;font-style:normal;font-size:13px;font-weight:600;padding:3px 10px;border-radius:999px;border:1px solid var(--line);color:var(--mut)}
.goal{margin:0 0 12px;font-weight:600}
.slides{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px}
.slides img{flex:none;width:min(260px,70vw);height:auto;border-radius:12px;scroll-snap-align:start;background:#0b1120}
.slides:focus-visible,button:focus-visible{outline:3px solid var(--acc);outline-offset:3px}
.hint{margin:4px 0 0;font-size:13px;color:var(--mut)}
details{margin-top:16px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 18px}
summary{font-weight:700;cursor:pointer}
details ol{margin:10px 0 0;padding-left:20px}details li{margin:4px 0}
.cap{margin-top:16px;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.caphead{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 8px 8px 18px;border-bottom:1px solid var(--line);font-weight:700}
button{font:inherit;font-weight:700;font-size:15px;min-height:44px;padding:0 18px;border-radius:10px;border:0;background:var(--acc);color:light-dark(#fff,#0b1120);cursor:pointer}
pre{margin:0;padding:16px 18px;white-space:pre-wrap;font:15px/1.6 'Plus Jakarta Sans',system-ui,sans-serif;max-height:280px;overflow:auto}
.stories{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.stories div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px}
.stories h3{margin:0 0 8px;font-size:18px}.stories ul{margin:0;padding-left:18px}
.tips{columns:2 320px;gap:32px}.tips p{break-inside:avoid;margin:0 0 14px}
footer{color:var(--mut);font-size:14px}
@media(max-width:600px){header .wrap{grid-template-columns:1fr}.fan{height:260px}.fan img{width:160px}.fan img:nth-child(1){transform:translateX(-100px) rotate(-8deg)}.fan img:nth-child(3){transform:translateX(100px) rotate(8deg)}.post{grid-template-columns:1fr;gap:12px}.when b{display:inline;margin-right:10px}.when span{display:inline}}
</style></head><body>
<header class="band"><div class="wrap">
  <div>
    <h1>Tu Instagram de diciembre, listo para publicar</h1>
    <p>17 publicaciones del 8 al 31 de diciembre para <b>@bryanjimenezpena</b>: la primera semana todos los días y luego 3 a 4 por semana. Cada una trae sus imágenes, la hora sugerida y el texto para copiar.</p>
    <p>Descarga las imágenes de la carpeta <b>instagram/img</b> del repositorio y súbelas en orden.</p>
    <div class="stats"><span>17 posts</span><span>11 carruseles</span><span>4 imágenes</span><span>2 Reels</span><span>51 imágenes 1080×1350</span></div>
  </div>
  <div class="fan" aria-hidden="true"><img src="img/05-2026-12-12-1.jpg" alt=""><img src="img/01-2026-12-08-1.jpg" alt=""><img src="img/03-2026-12-10-2.jpg" alt=""></div>
</div></header>
<nav class="scroll">${weeks.map(([n]) => `<a href="#semana-${n}">Semana ${n}</a>`).join('')}<a href="#historias">Historias</a><a href="#consejos">Consejos</a></nav>
${weeks.map(([n, t, d]) => `<section class="band" id="semana-${n}"><div class="wrap"><h2>${esc(t)}</h2><p class="lead">${esc(d)}</p>${posts.filter((p) => p.week === n).map(card).join('')}</div></section>`).join('')}
<section class="band" id="historias"><div class="wrap"><h2>Historias para cada semana</h2><p class="lead">Las historias mantienen la cuenta activa entre posts. Sube 2 o 3 por día.</p>
<div class="stories">${stories.map((s) => `<div><h3>Semana ${s.week}</h3><ul>${s.ideas.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div></div></section>
<section class="band" id="consejos"><div class="wrap"><h2>Antes de empezar</h2><div class="tips">
<p><b>Cambia tu bio.</b> Ejemplo: "Páginas web para negocios en RD 🇩🇴 · Diseño + WhatsApp + Google Maps · Escríbeme 👇" y pon el link de tu web.</p>
<p><b>Pásate a cuenta profesional de "Creador" o "Empresa"</b> si aún no lo es, para ver estadísticas y programar posts desde Meta Business Suite.</p>
<p><b>Programa todo de una vez.</b> En Meta Business Suite (gratis) puedes dejar los 17 posts programados con su fecha y hora.</p>
<p><b>Las horas son un punto de partida.</b> A las 2 o 3 semanas revisa en Estadísticas a qué hora está activa tu audiencia y ajústalas.</p>
<p><b>Responde todo comentario y DM</b> en la primera hora: eso ayuda al alcance. Yo puedo ayudarte a leerlos y redactar respuestas con el conector de Instagram.</p>
<p><b>Archiva o separa lo personal</b> si quieres que la cuenta se vea 100% de negocio; o crea una cuenta nueva solo para Web Studio.</p>
</div></div></section>
<footer class="band"><div class="wrap">Precios, plazos y proyectos tomados de tu web (src/data/content.js). Si cambias un precio allí, cámbialo también en los posts 05 y 14.</div></footer>
<script>{
const caps=${JSON.stringify(Object.fromEntries(posts.map((p) => [p.id, p.caption])))};
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-copy]');if(!b)return;
  try{await navigator.clipboard.writeText(caps[b.dataset.copy]);b.textContent='¡Copiado!'}
  catch{const r=document.createRange();r.selectNodeContents(document.getElementById('c'+b.dataset.copy));const s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Selecciónalo y copia'}
  setTimeout(()=>{b.textContent='Copiar texto'},1800)});
}</script>
</body></html>`
writeFileSync(join(here, 'index.html'), html)

const md = `# Calendario de Instagram · diciembre 2026

Cuenta: @bryanjimenezpena · Imágenes en \`instagram/img/\` (1080×1350, se suben en orden: -1, -2, -3…).
Para regenerarlas: \`node instagram/render.mjs\` y luego \`node instagram/build-page.mjs\`.

${posts.map((p) => `## ${p.id} · ${p.day} de diciembre · ${p.time} · ${p.format}

**Objetivo:** ${p.goal}
**Imágenes:** ${p.slides.map((_, i) => `\`${img(p, i)}\``).join(', ')}
${p.reel ? `\n**Guion del Reel:**\n${p.reel.map((l) => `- ${l}`).join('\n')}\n` : ''}
\`\`\`
${p.caption}
\`\`\`
`).join('\n')}
## Historias

${stories.map((s) => `**Semana ${s.week}:**\n${s.ideas.map((i) => `- ${i}`).join('\n')}`).join('\n\n')}
`
writeFileSync(join(here, 'CALENDARIO.md'), md)
console.log('index.html y CALENDARIO.md listos')
