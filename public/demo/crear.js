  const $ = (id) => document.getElementById(id)
  let tel = ''

  const buildMessage = (d, url) =>
`Hola, buenas. Mi nombre es ${d.yo}, hago páginas web para clínicas dentales.

Vi ${d.nombre} en Google y preparé una demo gratis de cómo se vería su página, con citas directas por WhatsApp:
${url}

Si le gusta, la tengo publicada en pocos días. ¿Le puedo enviar los detalles?`

  const syncSend = () => { $('send').href = `https://wa.me/${tel}?text=${encodeURIComponent($('msg').value)}` }

  $('f').addEventListener('submit', (e) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.target))
    tel = d.tel.replace(/\D/g, '')
    const p = new URLSearchParams()
    for (const k of ['nombre', 'doctor', 'ciudad', 'dir']) if (d[k].trim()) p.set(k, d[k].trim())
    p.set('tel', tel)
    if (d.color.toLowerCase() !== '#0f9fb5') p.set('color', d.color.slice(1))
    const url = `${location.origin}/demo/dental?${p}`
    $('link').textContent = url
    $('open').href = url
    $('msg').value = buildMessage(d, url)
    syncSend()
    $('out').hidden = false
    $('out').scrollIntoView({ behavior: 'smooth' })
  })

  $('msg').addEventListener('input', syncSend)
  const copy = (text, btn) => navigator.clipboard.writeText(text).then(() => {
    const t = btn.textContent; btn.textContent = '¡Copiado!'; setTimeout(() => (btn.textContent = t), 1500)
  })
  $('copy-link').onclick = (e) => copy($('link').textContent, e.target)
  $('copy-msg').onclick = (e) => copy($('msg').value, e.target)
