import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorAlert, Field } from '../components/ui.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/barbero'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = await login(form.email, form.password);
      navigate(location.state?.from || (u.role === 'admin' ? '/admin' : '/barbero'), { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 420, padding: 'var(--space-8) 0' }}>
      <form className="card stack" onSubmit={submit}>
        <div>
          <p className="eyebrow">Equipo</p>
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>Entrar al panel</h1>
          <p className="muted small">Para barberos y administración.</p>
        </div>
        <Field label="Correo" htmlFor="email">
          <input id="email" type="email" className="input" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Contraseña" htmlFor="password">
          <input id="password" type="password" className="input" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <ErrorAlert error={error} />
        <button className="btn btn--primary btn--lg" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        {import.meta.env.DEV && (
          <p className="small muted">Demo: admin@barberflow.local / Admin123! · carlos@barberflow.local / Barber123!</p>
        )}
      </form>
    </div>
  );
}
