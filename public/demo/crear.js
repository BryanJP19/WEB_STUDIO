  const $ = (id) => document.getElementById(id)
  let tel = ''

  // Cada tipo de demo: ruta, color por defecto y mensaje para el dueño
  const TIPOS = {
    dental: {
      path: '/demo/dental',
      color: '#0f9fb5',
      label: 'Nombre de la clínica *',
      placeholder: 'Clínica Dental Sonrisa',
      message: (d, url) =>
`Hola, buenas. Mi nombre es ${d.yo}, hago páginas web para clínicas dentales.

Vi ${d.nombre} en Google y preparé una demo gratis de cómo se vería su página, con citas directas por WhatsApp:
${url}

Si le gusta, la tengo publicada en pocos días. ¿Le puedo enviar los detalles?`,
    },
    dealer: {
      path: '/demo/dealer',
      color: '#d62828',
      label: 'Nombre del dealer *',
      placeholder: 'Auto Import Los Prados',
      message: (d, url) =>
`Hola, buenas. Mi nombre es ${d.yo}, hago páginas web para dealers de vehículos.

Vi ${d.nombre} en Google y preparé una demo gratis de cómo se vería su página, con su inventario, calculadora de financiamiento y contacto directo por WhatsApp:
${url}

Si le gusta, la tengo publicada en pocos días. ¿Le puedo enviar los detalles?`,
    },
  }

  const tipo = () => TIPOS[$('tipo').value] || TIPOS.dental
  const syncTipo = () => {
    const t = tipo()
    $('nombre-label').textContent = t.label
    document.querySelector('[name=nombre]').placeholder = t.placeholder
    $('doctor-field').hidden = $('tipo').value !== 'dental'
    $('color').value = t.color
    $('out').hidden = true
  }
  $('tipo').addEventListener('change', syncTipo)
  const pre = new URLSearchParams(location.search).get('tipo')
  if (pre && TIPOS[pre]) $('tipo').value = pre
  syncTipo()

  const syncSend = () => { $('send').href = `https://wa.me/${tel}?text=${encodeURIComponent($('msg').value)}` }

  $('f').addEventListener('submit', (e) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.target))
    const t = tipo()
    tel = d.tel.replace(/\D/g, '')
    const p = new URLSearchParams()
    const campos = $('tipo').value === 'dental' ? ['nombre', 'doctor', 'ciudad', 'dir'] : ['nombre', 'ciudad', 'dir']
    for (const k of campos) if ((d[k] || '').trim()) p.set(k, d[k].trim())
    p.set('tel', tel)
    if (d.color.toLowerCase() !== t.color) p.set('color', d.color.slice(1))
    const url = `${location.origin}${t.path}?${p}`
    $('link').textContent = url
    $('open').href = url
    $('msg').value = t.message(d, url)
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
