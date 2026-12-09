import { useState } from 'react'
import { CalendarHeart, Clock, MapPin, Phone, ShieldPlus, Sparkles, Smile } from 'lucide-react'
import { Accordion } from '@/components/ui'
import { WhatsAppButton } from '@/components/business'
import { BookingForm } from '@/components/business/forms'
import { isOn } from '../shared'
import { TemplateFooter } from '../TemplateFooter'
import { dentalDemo, type DentalConfig } from './config'
import '../templates-base.css'
import './dental.css'

const whyIcons = [Smile, ShieldPlus, Clock]

/** Plantilla para clínicas dentales y centros médicos: clara, redondeada y tranquila */
export default function DentalTemplate({ config = dentalDemo }: { config?: DentalConfig }) {
  const { business: b, sections } = config
  const categories = ['Todos', ...new Set(config.treatments.map((t) => t.category))]
  const [cat, setCat] = useState('Todos')
  const shown = cat === 'Todos' ? config.treatments : config.treatments.filter((t) => t.category === cat)

  return (
    <div className="tpl tpl-dental">
      <header className="tpl-nav tpl-dental__nav">
        <div className="tpl-container tpl-nav__inner">
          <a href="#inicio" className="tpl-dental__brand"><Smile size={26} aria-hidden="true" /> {b.name}</a>
          <nav className="tpl-nav__links" aria-label="Secciones">
            {isOn(sections, 'treatments') && <a href="#tratamientos">Tratamientos</a>}
            {isOn(sections, 'location') && <a href="#ubicacion">Ubicación</a>}
            {isOn(sections, 'faq') && <a href="#preguntas">Preguntas</a>}
          </nav>
          {isOn(sections, 'booking') && <a href="#cita" className="tpl-dental__btn tpl-dental__btn--sm">Pedir cita</a>}
        </div>
      </header>

      <main>
        <section id="inicio" className="tpl-dental__hero">
          <div className="tpl-container tpl-dental__hero-grid">
            <div>
              <p className="tpl-dental__pill">{b.tagline}</p>
              <h1>{config.hero.title}</h1>
              <p className="tpl-dental__lead">{config.hero.text}</p>
              <div className="tpl-dental__actions">
                {isOn(sections, 'booking') && <a href="#cita" className="tpl-dental__btn"><CalendarHeart size={20} aria-hidden="true" /> Solicitar cita</a>}
                <a href={`tel:${b.phoneDisplay.replace(/\D/g, '')}`} className="tpl-dental__btn tpl-dental__btn--ghost"><Phone size={18} aria-hidden="true" /> {b.phoneDisplay}</a>
              </div>
              <ul className="tpl-dental__badges">{config.hero.badges.map((x) => <li key={x}><Sparkles size={14} aria-hidden="true" /> {x}</li>)}</ul>
            </div>
            <aside className="tpl-dental__hours" aria-label="Horario">
              <h2><Clock size={20} aria-hidden="true" /> Horario</h2>
              <dl>{b.hours.map((h) => <div key={h.days}><dt>{h.days}</dt><dd>{h.time}</dd></div>)}</dl>
              <p><MapPin size={16} aria-hidden="true" /> {b.address}</p>
            </aside>
          </div>
        </section>

        {isOn(sections, 'treatments') && (
          <section id="tratamientos" className="tpl-section">
            <div className="tpl-container">
              <h2 className="tpl-dental__h2">Tratamientos</h2>
              <div className="tpl-dental__filters" role="group" aria-label="Filtrar tratamientos">
                {categories.map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
              </div>
              <ul className="tpl-dental__treatments">
                {shown.map((t) => (
                  <li key={t.name}>
                    <span className="tpl-dental__tag">{t.category}</span>
                    <h3>{t.name}</h3>
                    <p>{t.text}</p>
                    <p className="tpl-dental__duration"><Clock size={14} aria-hidden="true" /> {t.duration}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'why') && (
          <section className="tpl-section tpl-dental__tint">
            <div className="tpl-container">
              <h2 className="tpl-dental__h2">¿Por qué elegirnos?</h2>
              <ul className="tpl-dental__why">
                {config.why.map((w, i) => {
                  const Icon = whyIcons[i % whyIcons.length]!
                  return <li key={w.title}><span><Icon size={26} aria-hidden="true" /></span><h3>{w.title}</h3><p>{w.text}</p></li>
                })}
              </ul>
              {isOn(sections, 'insurance') && (
                <div className="tpl-dental__insurance">
                  <h3>Formas de pago y seguros</h3>
                  <ul>{config.insurance.map((s) => <li key={s}>{s}</li>)}</ul>
                </div>
              )}
            </div>
          </section>
        )}

        {isOn(sections, 'booking') && (
          <section id="cita" className="tpl-section">
            <div className="tpl-container tpl-dental__booking">
              <div>
                <h2 className="tpl-dental__h2">Solicita tu cita</h2>
                <p className="tpl-dental__lead">Elige el tratamiento, el día y la hora que prefieres. Te confirmamos la disponibilidad por WhatsApp.</p>
              </div>
              <div className="tpl-dental__card">
                <BookingForm services={config.treatments.map((t) => t.name)} slots={config.booking.slots} closedDays={config.booking.closedDays}
                  whatsappPhone={b.whatsapp} businessName={`${b.name} [Demo plantilla Dental]`} serviceLabel="Tratamiento" />
              </div>
            </div>
          </section>
        )}

        {isOn(sections, 'location') && (
          <section id="ubicacion" className="tpl-section tpl-dental__tint">
            <div className="tpl-container tpl-dental__location">
              <div className="tpl-dental__map" role="img" aria-label={`Mapa de ubicación: ${b.address}`}><MapPin size={40} aria-hidden="true" /><span>{b.address}</span></div>
              <div>
                <h2 className="tpl-dental__h2">Cómo llegar</h2>
                <p className="tpl-dental__lead">{b.address}</p>
                <p className="tpl-dental__note">En un proyecto real aquí se inserta el mapa de Google Maps del negocio.</p>
              </div>
            </div>
          </section>
        )}

        {isOn(sections, 'faq') && (
          <section id="preguntas" className="tpl-section">
            <div className="tpl-container" style={{ maxWidth: 760 }}>
              <h2 className="tpl-dental__h2">Preguntas frecuentes</h2>
              <Accordion items={config.faqs.map((f, i) => ({ id: `d${i}`, title: f.q, content: <p>{f.a}</p> }))} />
            </div>
          </section>
        )}
      </main>
      <TemplateFooter business={b} className="tpl-dental__footer" />
      <WhatsAppButton phone={b.whatsapp} message={`[Demo plantilla Dental] Hola ${b.name}`} origin="demo-dental" />
    </div>
  )
}
