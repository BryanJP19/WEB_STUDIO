(() => {
  // WhatsApp de Bryan Jiménez Web Studio (recibe a los dueños interesados)
  const STUDIO = '18094050662'

  const q = new URLSearchParams(location.search)
  const clean = (v, max = 80) => (v || '').replace(/\s+/g, ' ').trim().slice(0, max)
  const nombre = clean(q.get('nombre')) || 'Auto Import Demo'
  const ciudad = clean(q.get('ciudad'), 40) || 'tu ciudad'
  const dir = clean(q.get('dir'), 120) || (ciudad !== 'tu ciudad' ? ciudad : '')
  const tel = (q.get('tel') || '').replace(/\D/g, '').slice(0, 15) || STUDIO
  const color = /^[0-9a-f]{6}$/i.test(q.get('color') || '') ? '#' + q.get('color') : null
  const GENERIC = new Set(['auto', 'autos', 'import', 'imports', 'importadora', 'motor', 'motors', 'dealer', 'car', 'cars', 'investment', 'inversiones', 'srl', 'sa', 'sas', 's', 'a', 'de', 'del', 'la', 'el', 'y'])
  const words = nombre.split(/[\s,]+/).filter((w) => w && !GENERIC.has(w.toLowerCase().replace(/\./g, '')))
  const iniciales = !words.length ? '🚗'
    : words[0].length <= 3 ? words[0].toUpperCase()
    : words.slice(0, 2).map((w) => w[0].toUpperCase()).join('')

  // Solo texto (textContent): nada del enlace se interpreta como HTML
  const values = { nombre, ciudad, iniciales, dir: dir || 'Dirección del dealer' }
  document.querySelectorAll('[data-f]').forEach((el) => { el.textContent = values[el.dataset.f] })
  document.title = `${nombre} | Vehículos en ${ciudad}`

  if (color) {
    document.documentElement.style.setProperty('--c', color)
    document.documentElement.style.setProperty('--c-dark', `color-mix(in srgb, ${color} 72%, black)`)
  }

  const wa = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`
  document.querySelectorAll('[data-wa]').forEach((a) => { a.href = wa(tel, a.dataset.wa) })
  document.getElementById('call').href = `tel:+${tel}`

  const pitch = `Hola Bryan, vi la demo que hiciste para ${nombre} y me interesa tener la página.`
  document.getElementById('studio-link').href = wa(STUDIO, pitch)
  document.getElementById('studio-link-2').href = wa(STUDIO, pitch)

  const mapQuery = [nombre, dir].filter(Boolean).join(', ')
  document.getElementById('map').src = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`

  // Siluetas simples por tipo de vehículo (sin imágenes externas)
  const wheels = '<circle cx="80" cy="128" r="20" fill="#0f172a"/><circle cx="80" cy="128" r="9" fill="#94a3b8"/><circle cx="240" cy="128" r="20" fill="#0f172a"/><circle cx="240" cy="128" r="9" fill="#94a3b8"/>'
  const shapes = {
    Carro: (c) => `<path d="M20 118c0-14 6-22 20-25l42-8 36-25c8-5 17-8 27-8h50c11 0 21 4 29 11l26 24 20 5c11 3 18 11 18 22v6c0 5-3 8-8 8H28c-5 0-8-3-8-8z" fill="${c}"/><path d="M110 85l28-20c5-3 10-5 16-5h22v25zM190 60h14c8 0 14 3 20 8l18 17h-52z" fill="#e2e8f0" opacity=".9"/>${wheels}`,
    Jeepeta: (c) => `<path d="M20 120V96c0-8 5-14 13-16l45-10 30-28c6-6 14-9 23-9h92c10 0 19 4 25 11l24 26 18 4c12 3 20 12 20 24v22c0 5-3 8-8 8H28c-5 0-8-3-8-8z" fill="${c}"/><path d="M100 72l24-22c4-4 9-6 15-6h34v28zM183 44h30c7 0 13 3 17 8l18 20h-65z" fill="#e2e8f0" opacity=".9"/>${wheels}`,
    Camioneta: (c) => `<path d="M20 120V92c0-6 4-11 10-12h126V60c0-8 5-14 13-16l20-4h42c9 0 17 4 22 11l22 29 15 4c11 3 18 11 18 22v14c0 5-3 8-8 8H28c-5 0-8-3-8-8z" fill="${c}"/><path d="M196 48h34c6 0 11 3 15 7l17 23h-66z" fill="#e2e8f0" opacity=".9"/><path d="M30 86h120" stroke="rgba(0,0,0,.2)" stroke-width="3"/>${wheels}`,
  }
  const carSvg = (type, c) => `<svg viewBox="0 0 320 160" aria-hidden="true"><ellipse cx="160" cy="148" rx="140" ry="7" fill="rgba(15,23,42,.18)"/>${shapes[type](c)}</svg>`

  // Inventario de ejemplo (el dealer lo cambia en su sitio real)
  const cars = [
    { name: 'Toyota Corolla LE', year: 2019, type: 'Carro', price: 1150000, km: '58,000 km', fuel: 'Gasolina', trans: 'Automática', color: '#e5e7eb', tag: 'Más buscado' },
    { name: 'Hyundai Sonata', year: 2018, type: 'Carro', price: 895000, km: '72,000 km', fuel: 'GLP / Gasolina', trans: 'Automática', color: '#1f2937', tag: 'Económico' },
    { name: 'Honda CR-V EX', year: 2019, type: 'Jeepeta', price: 1690000, km: '49,000 km', fuel: 'Gasolina', trans: 'Automática', color: '#9ca3af' },
    { name: 'Hyundai Tucson', year: 2020, type: 'Jeepeta', price: 1580000, km: '41,000 km', fuel: 'Gasolina', trans: 'Automática', color: '#1e3a8a', tag: 'Recién llegada' },
    { name: 'Kia Sportage LX', year: 2018, type: 'Jeepeta', price: 1240000, km: '66,000 km', fuel: 'Gasolina', trans: 'Automática', color: '#7f1d1d' },
    { name: 'Toyota Hilux SR', year: 2018, type: 'Camioneta', price: 2350000, km: '88,000 km', fuel: 'Diésel', trans: 'Manual', color: '#f8fafc' },
  ]
  const money = (n) => 'RD$' + Math.round(n).toLocaleString('en-US')

  const grid = document.getElementById('cars')
  const calcCar = document.getElementById('calc-car')
  cars.forEach((car, i) => {
    const label = `${car.name} ${car.year}`
    const el = document.createElement('article')
    el.className = 'car'
    el.dataset.type = car.type
    el.innerHTML = `<div class="car__img">${carSvg(car.type, car.color)}</div>
      <div class="car__body"><h3></h3><div class="car__specs"></div>
      <div class="car__price"><b></b><small>${car.type}</small></div>
      <div class="car__actions"><a class="btn btn--main" target="_blank" rel="noopener">Me interesa</a><button class="btn btn--soft" type="button">Calcular cuota</button></div></div>`
    if (car.tag) { const t = document.createElement('span'); t.className = 'car__tag'; t.textContent = car.tag; el.querySelector('.car__img').append(t) }
    el.querySelector('h3').textContent = label
    const specs = el.querySelector('.car__specs')
    ;[car.km, car.fuel, car.trans].forEach((s) => { const x = document.createElement('span'); x.textContent = s; specs.append(x) })
    el.querySelector('.car__price b').textContent = money(car.price)
    el.querySelector('a').href = wa(tel, `Hola, me interesa el ${label} que vi en su página. ¿Sigue disponible?`)
    el.querySelector('button').addEventListener('click', () => {
      calcCar.value = String(i); pickCar()
      document.getElementById('financiamiento').scrollIntoView({ behavior: 'smooth' })
    })
    grid.append(el)
    calcCar.append(new Option(label, String(i)))
  })

  // Filtros por tipo
  const chips = document.querySelectorAll('#filters .chip')
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)))
    grid.querySelectorAll('.car').forEach((el) => { el.hidden = chip.dataset.type !== 'todos' && el.dataset.type !== chip.dataset.type })
  }))

  // Calculadora de cuota (ejemplo, tasa fija)
  const RATE = 0.14
  const price = document.getElementById('calc-price')
  const down = document.getElementById('calc-down')
  const term = document.getElementById('calc-term')
  const quota = () => {
    const p = Math.max(0, Number(price.value) || 0)
    const loan = p * (1 - Number(down.value) / 100)
    const r = RATE / 12, n = Number(term.value)
    return { p, loan, n, cuota: loan > 0 ? (loan * r) / (1 - Math.pow(1 + r, -n)) : 0 }
  }
  const render = () => {
    const { p, n, cuota } = quota()
    document.getElementById('calc-down-out').textContent = `${down.value} % (${money(p * Number(down.value) / 100)})`
    document.getElementById('calc-term-out').textContent = `${n} meses`
    document.getElementById('calc-out').textContent = money(cuota)
  }
  const pickCar = () => { price.value = cars[Number(calcCar.value)].price; render() }
  calcCar.addEventListener('change', pickCar)
  ;[price, down, term].forEach((el) => el.addEventListener('input', render))
  pickCar()

  document.getElementById('calc').addEventListener('submit', (e) => {
    e.preventDefault()
    const car = cars[Number(calcCar.value)]
    const { p, n, cuota } = quota()
    const msg = `Hola, quisiera una propuesta de financiamiento.\n*Vehículo:* ${car.name} ${car.year}\n*Precio:* ${money(p)}\n*Inicial:* ${down.value} %\n*Plazo:* ${n} meses\n*Cuota estimada:* ${money(cuota)}`
    window.open(wa(tel, msg), '_blank', 'noopener')
  })

  document.getElementById('lead').addEventListener('submit', (e) => {
    e.preventDefault()
    const f = new FormData(e.target)
    const msg = `Hola, estoy buscando un vehículo en ${nombre}.\n*Nombre:* ${f.get('n')}\n*Tipo:* ${f.get('t')}\n*Presupuesto:* ${f.get('p')}\n*Financiamiento:* ${f.get('f')}`
    window.open(wa(tel, msg), '_blank', 'noopener')
  })
})()
