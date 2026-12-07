import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { money } from '../utils/format.js';
import { ErrorAlert, Loading } from '../components/ui.jsx';
import './MockPayment.css';

/** Pasarela simulada (PAYMENT_PROVIDER=mock). Con Stripe, el cliente va a checkout.stripe.com. */
export default function MockPayment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [p, setP] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get(`/payments/mock/${id}`).then(setP).catch(setError); }, [id]);

  const act = async (action) => {
    setBusy(true);
    try {
      const r = await api.post(`/payments/mock/${id}/${action}`);
      navigate(`/cita/${r.code}?pago=${action === 'confirm' ? 'ok' : 'rechazado'}`, { replace: true });
    } catch (e) { setError(e); setBusy(false); }
  };

  if (error) return <div className="container mockpay"><ErrorAlert error={error} /></div>;
  if (!p) return <Loading />;

  return (
    <div className="container mockpay">
      <div className="mockpay__card">
        <p className="eyebrow">Pasarela de prueba</p>
        <h1>Pagar {p.kind === 'deposit' ? 'depósito' : 'cita'}</h1>
        <p className="mockpay__amount num">{money(p.amount)}</p>
        <p className="muted small">Cita {p.code}. Estás en modo simulación: no se cobra nada real.</p>
        <div className="mockpay__fake" aria-hidden="true">
          <span>4242 4242 4242 4242</span><span>12/34 · 123</span>
        </div>
        {p.status !== 'pending' ? (
          <div className="alert">Este pago ya está {p.status === 'succeeded' ? 'cobrado' : 'cerrado'}.</div>
        ) : (
          <div className="stack">
            <button className="btn btn--primary btn--lg" disabled={busy} onClick={() => act('confirm')}>Pagar {money(p.amount)}</button>
            <button className="btn btn--ghost" disabled={busy} onClick={() => act('fail')}>Simular pago rechazado</button>
          </div>
        )}
      </div>
    </div>
  );
}
