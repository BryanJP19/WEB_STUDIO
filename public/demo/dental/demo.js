(() => {
  // WhatsApp de Bryan Jiménez Web Studio (recibe a los dueños interesados)
  const STUDIO = '18094050662'

  const q = new URLSearchParams(location.search)
  const clean = (v, max = 80) => (v || '').replace(/\s+/g, ' ').trim().slice(0, max)
  const nombre = clean(q.get('nombre')) || 'Clínica Dental Sonrisa'
  const ciudad = clean(q.get('ciudad'), 40) || 'tu ciudad'
  const doctor = clean(q.get('doctor')) || 'Nuestro equipo'
  const dir = clean(q.get('dir'), 120) || (ciudad !== 'tu ciudad' ? ciudad : '')
  const tel = (q.get('tel') || '').replace(/\D/g, '').slice(0, 15) || STUDIO
  const color = /^[0-9a-f]{6}$/i.test(q.get('color') || '') ? '#' + q.get('color') : null
  const iniciales = nombre.replace(/cl[ií]nica|dental|consultorio|centro|odontol[oó]gic[oa]|\bde(l)?\b|\bla\b/gi, ' ')
    .split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '🦷'

  // Solo texto (textContent): nada del enlace se interpreta como HTML
  const values = { nombre, ciudad, doctor, iniciales, dir: dir || 'Dirección de la clínica' }
  document.querySelectorAll('[data-f]').forEach((el) => { el.textContent = values[el.dataset.f] })
  document.title = `${nombre} | Odontología en ${ciudad}`

  if (color) {
    document.documentElement.style.setProperty('--c', color)
    document.documentElement.style.setProperty('--c-dark', `color-mix(in srgb, ${color} 75%, black)`)
  }

  const wa = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`
  document.querySelectorAll('[data-wa]').forEach((a) => { a.href = wa(tel, a.dataset.wa) })
  document.getElementById('call').href = `tel:+${tel}`

  const pitch = `Hola Bryan, vi la demo que hiciste para ${nombre} y me interesa tener la página.`
  document.getElementById('studio-link').href = wa(STUDIO, pitch)
  document.getElementById('studio-link-2').href = wa(STUDIO, pitch)

  const mapQuery = [nombre, dir].filter(Boolean).join(', ')
  document.getElementById('map').src = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`

  const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
  const services = [
    ['Limpieza dental', 'Elimina sarro y manchas, y previene caries y enfermedades de las encías.', '<path d="M12 3v4M8 5l2 3M16 5l-2 3"/><path d="M7 10c-2 0-3 2-3 4 0 3 2 4 2 7h3l1-4h4l1 4h3c0-3 2-4 2-7 0-2-1-4-3-4-2 0-3 1-5 1s-3-1-5-1z"/>'],
    ['Blanqueamiento', 'Una sonrisa varios tonos más blanca, con un tratamiento seguro y supervisado.', '<path d="M12 2l1.8 4.6L18 8l-4.2 1.4L12 14l-1.8-4.6L6 8l4.2-1.4z"/><path d="M5 16l.9 2.1L8 19l-2.1.9L5 22l-.9-2.1L2 19l2.1-.9zM19 14l.7 1.6 1.6.7-1.6.7L19 18.6l-.7-1.6-1.6-.7 1.6-.7z"/>'],
    ['Ortodoncia', 'Brackets y alineadores para corregir la posición de tus dientes a cualquier edad.', '<rect x="3" y="9" width="18" height="6" rx="2"/><path d="M7 9v6M12 9v6M17 9v6M3 12h18"/>'],
    ['Implantes dentales', 'Reemplaza dientes perdidos con una solución fija, natural y duradera.', '<path d="M8 3h8l-1 5H9z"/><path d="M10 8v3l-1 2 2 1-1 2 2 1-1 2M14 8v11"/>'],
    ['Endodoncia', 'Tratamiento de conducto para salvar dientes dañados y eliminar el dolor.', '<path d="M7 4c-2 0-3 2-3 4 0 3 2 4 2 8 0 3 1 5 3 5 1 0 1-3 2-5h2c1 2 1 5 2 5 2 0 3-2 3-5 0-4 2-5 2-8 0-2-1-4-3-4-2 0-3 1-5 1S9 4 7 4z"/><path d="M12 7v6"/>'],
    ['Odontopediatría', 'Atención especial para niños, en un ambiente tranquilo y amigable.', '<circle cx="12" cy="8" r="4"/><path d="M10 8h.01M14 8h.01M10.5 10a2 2 0 0 0 3 0"/><path d="M6 21c0-3.3 2.7-6 6-6s6 2.7 6 6"/>'],
  ]
  const grid = document.getElementById('services')
  const select = document.getElementById('service-select')
  services.forEach(([name, text, d]) => {
    const card = document.createElement('article')
    card.className = 'card'
    card.innerHTML = `<span class="card__icon">${icon(d)}</span><h3></h3><p></p><a target="_blank" rel="noopener">Consultar por WhatsApp →</a>`
    card.querySelector('h3').textContent = name
    card.querySelector('p').textContent = text
    card.querySelector('a').href = wa(tel, `Hola, quisiera información sobre ${name.toLowerCase()}.`)
    grid.append(card)
    select.append(new Option(name, name))
  })
  select.append(new Option('Evaluación general', 'Evaluación general'))

  document.getElementById('book').addEventListener('submit', (e) => {
    e.preventDefault()
    const f = new FormData(e.target)
    const msg = `Hola, quisiera agendar una cita en ${nombre}.\n*Nombre:* ${f.get('n')}\n*Servicio:* ${f.get('s')}\n*Día:* ${f.get('d')}\n*Horario:* ${f.get('h')}`
    window.open(wa(tel, msg), '_blank', 'noopener')
  })
})()
