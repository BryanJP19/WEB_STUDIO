import { useMemo, useState } from 'react'
import { Clock, Flame, MapPin, Minus, Plus, ShoppingBag } from 'lucide-react'
import { Tabs } from '@/components/ui'
import { WhatsAppButton, WhatsAppIcon } from '@/components/business'
import { BookingForm } from '@/components/business/forms'
import { waLink, waMessage } from '@/services/whatsapp'
import { formatDOP } from '@/utils/format'
import { isOn } from '../shared'
import { TemplateFooter } from '../TemplateFooter'
import { restaurantDemo, type RestaurantConfig } from './config'
import '../templates-base.css'
import './restaurant.css'

/** Plantilla para restaurantes: menú por categorías, pedido por WhatsApp y reservas */
export default function RestaurantTemplate({ config = restaurantDemo }: { config?: RestaurantConfig }) {
  const { business: b, sections } = config
  const [order, setOrder] = useState<Record<string, number>>({})
  const allDishes = useMemo(() => config.menu.flatMap((c) => c.dishes), [config.menu])
  const lines = allDishes.filter((d) => order[d.name])
  const total = lines.reduce((s, d) => s + d.price * (order[d.name] ?? 0), 0)
  const change = (name: string, delta: number) => setOrder((o) => ({ ...o, [name]: Math.max(0, Math.min(20, (o[name] ?? 0) + delta)) }))
  const orderEnabled = isOn(sections, 'order')

  const orderMsg = waMessage(`[Demo plantilla Restaurant] Hola ${b.name}, quiero hacer un pedido:`, [
    ...lines.map((d) => [`${order[d.name]} × ${d.name}`, formatDOP(d.price * (order[d.name] ?? 0))] as [string, string]),
    ['Total estimado', formatDOP(total)],
  ])

  return (
    <div className="tpl tpl-rest">
      <header className="tpl-nav tpl-rest__nav">
        <div className="tpl-container tpl-nav__inner">
          <a href="#inicio" className="tpl-rest__brand"><Flame size={22} aria-hidden="true" /> {b.name}</a>
          <nav className="tpl-nav__links" aria-label="Secciones">
            {isOn(sections, 'menu') && <a href="#menu">Menú</a>}
            {isOn(sections, 'story') && <a href="#historia">Historia</a>}
            {isOn(sections, 'location') && <a href="#ubicacion">Ubicación</a>}
          </nav>
          {isOn(sections, 'reservations') && <a href="#reservas" className="tpl-rest__btn tpl-rest__btn--sm">Reservar</a>}
        </div>
      </header>

      <main>
        <section id="inicio" className="tpl-rest__hero">
          <div className="tpl-container">
            <p className="tpl-rest__kicker">{config.hero.kicker}</p>
            <h1>{config.hero.title}</h1>
            <p className="tpl-rest__lead">{config.hero.text}</p>
            <div className="tpl-rest__actions">
              {isOn(sections, 'menu') && <a href="#menu" className="tpl-rest__btn">Ver el menú</a>}
              {isOn(sections, 'reservations') && <a href="#reservas" className="tpl-rest__btn tpl-rest__btn--line">Reservar mesa</a>}
            </div>
            <p className="tpl-rest__hours"><Clock size={16} aria-hidden="true" /> {b.hours.map((h) => `${h.days}: ${h.time}`).join(' · ')}</p>
          </div>
        </section>

        {isOn(sections, 'menu') && (
          <section id="menu" className="tpl-section">
            <div className="tpl-container tpl-rest__menu-wrap">
              <div>
                <h2 className="tpl-rest__h2">Nuestro menú</h2>
                <Tabs label="Categorías del menú" items={config.menu.map((c) => ({
                  id: c.category.toLowerCase().replace(/\s+/g, '-'), label: c.category,
                  content: (
                    <ul className="tpl-rest__dishes">
                      {c.dishes.map((d) => (
                        <li key={d.name}>
                          <div className="tpl-rest__dish-head">
                            <h3>{d.name}</h3>
                            <span className="tpl-rest__dots" aria-hidden="true" />
                            <strong>{formatDOP(d.price)}</strong>
                          </div>
                          <p>{d.description}</p>
                          <div className="tpl-rest__dish-foot">
                            {d.tags?.map((t) => <span key={t} className="tpl-rest__tag">{t}</span>)}
                            {orderEnabled && (
                              <span className="tpl-rest__qty" role="group" aria-label={`Cantidad de ${d.name}`}>
                                <button type="button" onClick={() => change(d.name, -1)} disabled={!order[d.name]} aria-label={`Quitar ${d.name}`}><Minus size={16} /></button>
                                <output aria-live="polite">{order[d.name] ?? 0}</output>
                                <button type="button" onClick={() => change(d.name, 1)} aria-label={`Añadir ${d.name}`}><Plus size={16} /></button>
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ),
                }))} />
              </div>
              {orderEnabled && (
                <aside className="tpl-rest__order" aria-label="Tu pedido">
                  <h3><ShoppingBag size={20} aria-hidden="true" /> Tu pedido</h3>
                  {lines.length === 0 ? <p className="tpl-rest__muted">Añade platos con el botón +</p> : (
                    <ul>{lines.map((d) => <li key={d.name}><span>{order[d.name]} × {d.name}</span><span>{formatDOP(d.price * (order[d.name] ?? 0))}</span></li>)}</ul>
                  )}
                  <p className="tpl-rest__total"><span>Total</span><strong>{formatDOP(total)}</strong></p>
                  <a className={`btn btn--whatsapp btn--block${lines.length ? '' : ' is-disabled'}`} aria-disabled={!lines.length}
                     href={lines.length ? waLink(orderMsg, b.whatsapp) : undefined} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon size={18} /> <span>Pedir por WhatsApp</span>
                  </a>
                  <p className="tpl-rest__muted">{config.delivery.note}</p>
                </aside>
              )}
            </div>
          </section>
        )}

        {isOn(sections, 'story') && (
          <section id="historia" className="tpl-section tpl-rest__story">
            <div className="tpl-container tpl-rest__story-grid">
              <h2 className="tpl-rest__h2">{config.story.title}</h2>
              <p className="tpl-rest__lead">{config.story.text}</p>
            </div>
          </section>
        )}

        {isOn(sections, 'gallery') && (
          <section className="tpl-section" aria-label="Galería">
            <div className="tpl-container">
              <ul className="tpl-rest__gallery">
                {config.gallery.map((g) => <li key={g.caption} style={{ background: g.color }}><span><span className="sr-only">Foto ilustrativa: </span>{g.caption}</span></li>)}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'reservations') && (
          <section id="reservas" className="tpl-section tpl-rest__story">
            <div className="tpl-container tpl-rest__res">
              <div>
                <h2 className="tpl-rest__h2">Reserva tu mesa</h2>
                <p className="tpl-rest__lead">Te confirmamos por WhatsApp. Para grupos de más de 12 personas, escríbenos directamente.</p>
              </div>
              <div className="tpl-rest__card">
                <BookingForm services={['Salón', 'Terraza', 'Sin preferencia']} serviceLabel="Zona" partySize submitLabel="Solicitar reserva"
                  slots={config.reservations.slots} closedDays={config.reservations.closedDays} whatsappPhone={b.whatsapp} businessName={`${b.name} [Demo plantilla Restaurant]`} />
              </div>
            </div>
          </section>
        )}

        {isOn(sections, 'location') && (
          <section id="ubicacion" className="tpl-section">
            <div className="tpl-container tpl-rest__loc">
              <MapPin size={28} aria-hidden="true" />
              <h2 className="tpl-rest__h2">{b.address}</h2>
              {b.hours.map((h) => <p key={h.days} className="tpl-rest__muted">{h.days}: {h.time}</p>)}
            </div>
          </section>
        )}
      </main>
      <TemplateFooter business={b} className="tpl-rest__footer" />
      <WhatsAppButton phone={b.whatsapp} message={`[Demo plantilla Restaurant] Hola ${b.name}`} origin="demo-restaurant" />
    </div>
  )
}
