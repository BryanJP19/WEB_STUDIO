import { Scale, ShieldCheck, Lightbulb, ArrowRight } from 'lucide-react'
import { Accordion } from '@/components/ui'
import { WhatsAppButton } from '@/components/business'
import { ContactForm } from '@/components/business/forms'
import { waLink } from '@/services/whatsapp'
import { isOn } from '../shared'
import { TemplateFooter } from '../TemplateFooter'
import { corporateDemo, type CorporateConfig } from './config'
import '../templates-base.css'
import './corporate.css'

const valueIcons = [Lightbulb, ShieldCheck, Scale]

/** Plantilla para empresas y servicios profesionales: sobria, serif y orientada a la confianza */
export default function CorporateTemplate({ config = corporateDemo }: { config?: CorporateConfig }) {
  const { business: b, sections } = config
  return (
    <div className="tpl tpl-corp">
      <header className="tpl-nav tpl-corp__nav">
        <div className="tpl-container tpl-nav__inner">
          <a href="#inicio" className="tpl-corp__brand">{b.name}</a>
          <nav className="tpl-nav__links" aria-label="Secciones">
            {isOn(sections, 'areas') && <a href="#areas">Áreas</a>}
            {isOn(sections, 'approach') && <a href="#firma">La firma</a>}
            {isOn(sections, 'team') && <a href="#equipo">Equipo</a>}
            {isOn(sections, 'contact') && <a href="#consulta">Contacto</a>}
          </nav>
          <a href="#consulta" className="tpl-corp__btn tpl-corp__btn--sm">{config.hero.primaryCta}</a>
        </div>
      </header>

      <main>
        <section id="inicio" className="tpl-corp__hero">
          <div className="tpl-container tpl-corp__hero-grid">
            <div>
              <p className="tpl-corp__eyebrow">{config.hero.eyebrow}</p>
              <h1>{config.hero.title}</h1>
              <p className="tpl-corp__lead">{config.hero.text}</p>
              <div className="tpl-corp__actions">
                <a href="#consulta" className="tpl-corp__btn">{config.hero.primaryCta} <ArrowRight size={18} aria-hidden="true" /></a>
                <a href={waLink(`[Demo plantilla Corporate] Hola ${b.name}, quiero hacer una consulta.`, b.whatsapp)} target="_blank" rel="noopener noreferrer" className="tpl-corp__link">Escribir por WhatsApp</a>
              </div>
            </div>
            <aside className="tpl-corp__card" aria-label="Horario de atención">
              <h2>Atención</h2>
              {b.hours.map((h) => <p key={h.days}><strong>{h.days}</strong><br />{h.time}</p>)}
              <p><strong>Oficina</strong><br />{b.address}</p>
            </aside>
          </div>
        </section>

        {isOn(sections, 'areas') && (
          <section id="areas" className="tpl-section">
            <div className="tpl-container">
              <h2 className="tpl-corp__h2">Áreas de práctica</h2>
              <div className="tpl-corp__areas">
                {config.areas.map((a, i) => (
                  <article key={a.title}>
                    <span className="tpl-corp__num">{String(i + 1).padStart(2, '0')}</span>
                    <h3>{a.title}</h3>
                    <p>{a.text}</p>
                    <ul>{a.points.map((p) => <li key={p}>{p}</li>)}</ul>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {isOn(sections, 'approach') && (
          <section id="firma" className="tpl-section tpl-corp__dark">
            <div className="tpl-container tpl-corp__split">
              <div>
                <h2 className="tpl-corp__h2">{config.approach.title}</h2>
                {config.approach.paragraphs.map((p) => <p key={p} className="tpl-corp__lead">{p}</p>)}
              </div>
              <ul className="tpl-corp__values">
                {config.approach.values.map((v, i) => {
                  const Icon = valueIcons[i % valueIcons.length]!
                  return <li key={v.title}><Icon size={22} aria-hidden="true" /><div><h3>{v.title}</h3><p>{v.text}</p></div></li>
                })}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'team') && (
          <section id="equipo" className="tpl-section">
            <div className="tpl-container">
              <h2 className="tpl-corp__h2">Nuestro equipo</h2>
              <ul className="tpl-corp__team">
                {config.team.map((m) => (
                  <li key={m.name}>
                    <span className="tpl-corp__avatar" aria-hidden="true">{m.name.split(' ').slice(-2).map((w) => w[0]).join('')}</span>
                    <h3>{m.name}</h3>
                    <p className="tpl-corp__role">{m.role}</p>
                    <p>{m.bio}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'process') && (
          <section className="tpl-section tpl-corp__soft">
            <div className="tpl-container">
              <h2 className="tpl-corp__h2">Cómo trabajamos</h2>
              <ol className="tpl-corp__process">{config.process.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p></li>)}</ol>
            </div>
          </section>
        )}

        {isOn(sections, 'faq') && (
          <section className="tpl-section">
            <div className="tpl-container tpl-corp__narrow">
              <h2 className="tpl-corp__h2">Preguntas frecuentes</h2>
              <Accordion items={config.faqs.map((f, i) => ({ id: `q${i}`, title: f.q, content: <p>{f.a}</p> }))} />
            </div>
          </section>
        )}

        {isOn(sections, 'contact') && (
          <section id="consulta" className="tpl-section tpl-corp__soft">
            <div className="tpl-container tpl-corp__narrow">
              <h2 className="tpl-corp__h2">Solicite una consulta</h2>
              <p className="tpl-corp__lead">Cuéntenos brevemente su caso y le contactaremos en horario laboral.</p>
              <div className="tpl-corp__form">
                <ContactForm whatsappPhone={b.whatsapp} whatsappIntro={`[Demo plantilla Corporate] Hola ${b.name}, solicito una consulta.`} topics={config.consultationTopics} origin="demo-corporate" />
              </div>
            </div>
          </section>
        )}
      </main>
      <TemplateFooter business={b} className="tpl-corp__footer" />
      <WhatsAppButton phone={b.whatsapp} message={`[Demo plantilla Corporate] Hola ${b.name}`} origin="demo-corporate" />
    </div>
  )
}
