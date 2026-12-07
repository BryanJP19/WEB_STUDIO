import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';
import './DashboardLayout.css';

const NAV = {
  admin: [
    ['/admin', 'Panel', true],
    ['/admin/agenda', 'Agenda'],
    ['/admin/barberos', 'Barberos'],
    ['/admin/servicios', 'Servicios'],
    ['/admin/clientes', 'Clientes'],
    ['/admin/promociones', 'Promociones'],
    ['/admin/lista-espera', 'Lista de espera'],
    ['/admin/bloqueos', 'Bloqueos'],
    ['/admin/ganancias', 'Comisiones'],
    ['/admin/ajustes', 'Ajustes'],
  ],
  barber: [
    ['/barbero', 'Mi agenda', true],
    ['/barbero/bloqueos', 'Bloqueos'],
    ['/barbero/ganancias', 'Ganancias'],
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className={`dash ${open ? 'dash--open' : ''}`}>
      <aside className="dash__side">
        <Link to="/" className="dash__brand"><Logo /><span>BarberFlow</span></Link>
        <nav className="dash__nav" onClick={() => setOpen(false)}>
          {NAV[user.role].map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end} className="dash__link">{label}</NavLink>
          ))}
        </nav>
        <div className="dash__user">
          <div>
            <strong className="small">{user.name}</strong>
            <p className="muted small">{user.role === 'admin' ? 'Administrador' : 'Barbero'}</p>
          </div>
          <button className="btn btn--ghost btn--sm" onClick={logout}>Salir</button>
        </div>
      </aside>
      <div className="dash__main">
        <header className="dash__top">
          <button className="btn btn--ghost btn--sm dash__menu" onClick={() => setOpen((o) => !o)} aria-expanded={open}>☰ Menú</button>
          <Link to="/reservar" className="btn btn--sm" target="_blank">Ver reservas públicas ↗</Link>
        </header>
        <div className="dash__content"><Outlet /></div>
      </div>
      {open && <button className="dash__scrim" aria-label="Cerrar menú" onClick={() => setOpen(false)} />}
    </div>
  );
}
