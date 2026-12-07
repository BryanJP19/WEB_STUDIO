import { Link, NavLink, Outlet } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';
import './PublicLayout.css';

export default function PublicLayout() {
  const { config } = useConfig();
  const { user } = useAuth();
  return (
    <div className="public">
      <header className="public__header">
        <div className="container public__bar">
          <Link to="/" className="public__brand" aria-label="Inicio">
            <Logo />
            <span>{config?.business_name ?? 'BarberFlow'}</span>
          </Link>
          <nav className="public__nav">
            <NavLink to="/mi-cita" className="public__link">Mi cita</NavLink>
            <NavLink to={user ? (user.role === 'admin' ? '/admin' : '/barbero') : '/login'} className="public__link">
              {user ? 'Panel' : 'Equipo'}
            </NavLink>
            <Link to="/reservar" className="btn btn--primary btn--sm">Reservar</Link>
          </nav>
        </div>
        <div className="stripe" />
      </header>
      <main className="public__main"><Outlet /></main>
      <footer className="public__footer">
        <div className="container row row--between small muted">
          <span>© {new Date().getFullYear()} {config?.business_name ?? 'BarberFlow'}</span>
          <span>Reservas en línea con BarberFlow</span>
        </div>
      </footer>
    </div>
  );
}
