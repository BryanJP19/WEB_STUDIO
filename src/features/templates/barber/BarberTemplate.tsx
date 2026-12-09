import { Clock, MapPin, Scissors, Star } from 'lucide-react'
import { WhatsAppButton } from '@/components/business'
import { BookingForm } from '@/components/business/forms'
import { formatDOP } from '@/utils/format'
import { isOn } from '../shared'
import { TemplateFooter } from '../TemplateFooter'
import { barberDemo, type BarberConfig } from './config'
import '../templates-base.css'
import './barber.css'

/** Plantilla para barberías: oscura, contundente, centrada en reservar turno */
export default function BarberTemplate({ config = barberDemo }: { config?: BarberConfig }) {
  const { business: b, sections } = config
  const booking = isOn(sections, 'booking')

  return (
    <div className="tpl tpl-barber">
      <header className="tpl-nav tpl-barber__nav">
        <div className="tpl-container tpl-nav__inner">
          <a href="#inicio" className="tpl-barber__brand"><Scissors size={22} aria-hidden="true" /> {b.name}</a>
          <nav className="tpl-nav__links" aria-label="Secciones">
            {isOn(sections, 'services') && <a href="#precios">Precios</a>}
            {isOn(sections, 'cuts') && <a href="#cortes">Cortes</a>}
            {isOn(sections, 'team') && <a href="#equipo">Equipo</a>}
          </nav>
          {booking && <a href="#turno" className="tpl-barber__btn tpl-barber__btn--sm">Reservar</a>}
        </div>
      </header>

      <main>
        <section id="inicio" className="tpl-barber__hero">
          <div className="tpl-container">
            <p className="tpl-barber__eyebrow">{b.tagline}</p>
            <h1>{config.hero.title} <span>{config.hero.highlight}</span></h1>
            <p className="tpl-barber__lead">{config.hero.text}</p>
            <div className="tpl-barber__actions">
              {booking && <a href="#turno" className="tpl-barber__btn">Reservar turno</a>}
              {isOn(sections, 'services') && <a href="#precios" className="tpl-barber__btn tpl-barber__btn--ghost">Ver precios</a>}
            </div>
            <ul className="tpl-barber__strip" aria-label="Datos rápidos">
              <li><Clock size={18} aria-hidden="true" /> {b.hours[0]?.days}: {b.hours[0]?.time}</li>
              <li><MapPin size={18} aria-hidden="true" /> {b.address}</li>
            </ul>
          </div>
        </section>

        {isOn(sections, 'services') && (
          <section id="precios" className="tpl-section">
            <div className="tpl-container">
              <h2 className="tpl-barber__h2">Servicios <span>& precios</span></h2>
              <ul className="tpl-barber__prices">
                {config.services.map((s) => (
                  <li key={s.name}>
                    <div>
                      <h3>{s.name} {s.popular && <span className="tpl-barber__hot"><Star size={12} aria-hidden="true" /> Popular</span>}</h3>
                      <p>{s.duration}</p>
                    </div>
                    <strong>{formatDOP(s.price)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'cuts') && (
          <section id="cortes" className="tpl-section tpl-barber__alt">
            <div className="tpl-container">
              <h2 className="tpl-barber__h2">Estilos <span>que hacemos</span></h2>
              <ul className="tpl-barber__cuts">
                {config.cuts.map((c, i) => (
                  <li key={c.name} style={{ background: c.color }}>
                    <span className="tpl-barber__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span><span className="sr-only">Imagen ilustrativa: </span>{c.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'team') && (
          <section id="equipo" className="tpl-section">
            <div className="tpl-container">
              <h2 className="tpl-barber__h2">El <span>equipo</span></h2>
              <ul className="tpl-barber__team">
                {config.team.map((m) => (
                  <li key={m.name}>
                    <span className="tpl-barber__avatar" aria-hidden="true">{m.name.slice(0, 1)}</span>
                    <h3>{m.name}</h3>
                    <p>{m.specialty}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {booking && (
          <section id="turno" className="tpl-section tpl-barber__alt">
            <div className="tpl-container tpl-barber__booking">
              <div>
                <h2 className="tpl-barber__h2">Reserva <span>tu turno</span></h2>
                <p className="tpl-barber__lead">{config.booking.note}</p>
              </div>
              <div className="tpl-barber__card">
                <BookingForm services={config.services.map((s) => `${s.name} · ${formatDOP(s.price)}`)} serviceLabel="Servicio"
                  slots={config.booking.slots} closedDays={config.booking.closedDays} whatsappPhone={b.whatsapp}
                  businessName={`${b.name} [Demo plantilla Barber]`} submitLabel="Reservar por WhatsApp" />
              </div>
            </div>
          </section>
        )}

        {isOn(sections, 'location') && (
          <section className="tpl-section" aria-label="Ubicación y horario">
            <div className="tpl-container tpl-barber__loc">
              <div><h2 className="tpl-barber__h2">Dónde <span>estamos</span></h2><p>{b.address}</p></div>
              <ul>{b.hours.map((h) => <li key={h.days}><span>{h.days}</span><strong>{h.time}</strong></li>)}</ul>
            </div>
          </section>
        )}
      </main>
      <TemplateFooter business={b} className="tpl-barber__footer" />
      <WhatsAppButton phone={b.whatsapp} message={`[Demo plantilla Barber] Hola ${b.name}, quiero un turno`} origin="demo-barber" />
    </div>
  )
}
