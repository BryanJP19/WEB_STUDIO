import { sectors } from '../data/content.js'
import '../styles/Sections.css'

export default function Sectors() {
  return (
    <section id="sectores" className="section section--alt">
      <div className="container">
        <h2>Sectores que atendemos</h2>
        <p className="section__lead">Soluciones pensadas para el tipo de negocio que tienes.</p>
        <div className="grid grid--3">
          {sectors.map((s) => (
            <article key={s.id} className="sector">
              <span className="sector__icon" aria-hidden="true">{s.icon}</span>
              <h3>{s.name}</h3>
              <p className="sector__text">{s.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
