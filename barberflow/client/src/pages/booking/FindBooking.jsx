import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function FindBooking() {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  return (
    <div className="container" style={{ maxWidth: 480, padding: 'var(--space-8) 0' }}>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); navigate(`/cita/${code.trim().toUpperCase()}`); }}>
        <div>
          <p className="eyebrow">Mi cita</p>
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>Consulta tu reserva</h1>
          <p className="muted small">Escribe el código que recibiste por WhatsApp o correo (ej. BF-7KQ2M9XA).</p>
        </div>
        <input className="input num" required placeholder="BF-XXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Código de cita" />
        <button className="btn btn--primary">Buscar</button>
      </form>
    </div>
  );
}
