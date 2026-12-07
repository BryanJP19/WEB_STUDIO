import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useConfig } from '../context/ConfigContext.jsx';
import { money, fmtDuration } from '../utils/format.js';
import './Home.css';

export default function Home() {
  const { config } = useConfig();
  const [services, setServices] = useState([]);
  const [barbers, setBarbers] = useState([]);

  useEffect(() => {
    api.get('/public/services').then(setServices).catch(() => {});
    api.get('/public/barbers').then(setBarbers).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">Barbería · Reservas en línea</p>
            <h1 className="hero__title">Tu corte,<br />a tu hora.</h1>
            <p className="hero__lead">
              Elige barbero, servicio y horario con disponibilidad real. Confirmación al instante por WhatsApp.
            </p>
            <div className="row">
              <Link to="/reservar" className="btn btn--primary btn--lg">Reservar ahora</Link>
              <Link to="/mi-cita" className="btn btn--lg">Ya tengo cita</Link>
            </div>
            <ul className="hero__facts small">
              <li><strong>{barbers.length || '—'}</strong> barberos</li>
              <li><strong>{config?.cancel_window_hours ?? 12} h</strong> para cancelar sin cargo</li>
              <li><strong>{config?.loyalty_target_visits ?? 10}</strong> visitas = {config?.loyalty_reward_percent ?? 50}% off</li>
            </ul>
          </div>
          <div className="hero__art" aria-hidden="true">
            <div className="hero__pole" />
            <div className="hero__grid" />
          </div>
        </div>
      </section>

      <section className="container section">
        <header className="section__head">
          <p className="eyebrow">Servicios</p>
          <h2>Precios claros, sin sorpresas</h2>
        </header>
        <div className="menu">
          {services.map((s) => (
            <div key={s.id} className="menu__item">
              <div>
                <strong>{s.name}</strong>
                <p className="muted small">{s.description}</p>
              </div>
              <span className="menu__dots" />
              <div className="menu__price">
                <strong className="num">{money(s.price)}</strong>
                <span className="muted small num">{fmtDuration(s.duration_min)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container section">
        <header className="section__head">
          <p className="eyebrow">El equipo</p>
          <h2>Elige con quién</h2>
        </header>
        <div className="team">
          {barbers.map((b) => (
            <Link key={b.id} to={`/reservar?branch=${b.branch_id}&barber=${b.id}`} className="team__card" style={{ '--c': b.color }}>
              <span className="team__initials">{b.display_name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
              <strong>{b.display_name}</strong>
              <span className="muted small">{b.specialty}</span>
              <span className="team__cta small">Reservar con {b.display_name.split(' ')[0]} →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="cta">
          <div>
            <h2>¿Listo para el próximo corte?</h2>
            <p className="muted">Paga en línea o en el local. Te recordamos 24 h y 2 h antes.</p>
          </div>
          <Link to="/reservar" className="btn btn--primary btn--lg">Reservar</Link>
        </div>
      </section>
    </>
  );
}
