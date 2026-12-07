import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { money, fmtDate, PAYMENT_KIND, PAYMENT_METHOD } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, StatusBadge } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import SlotPicker from '../../components/SlotPicker.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import './BookingDetail.css';

export default function BookingDetail() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const toast = useToast();
  const [b, setB] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null); // 'cancel' | 'reschedule'

  const load = () => api.get(`/bookings/${code}`).then(setB).catch(setError);
  useEffect(() => {
    load();
    // Tras volver de la pasarela el webhook puede tardar unos segundos: refrescamos un par de veces.
    if (params.get('pago') === 'ok') {
      const t1 = setTimeout(load, 2500);
      const t2 = setTimeout(load, 6000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="container detail"><ErrorAlert error={error} /><Link to="/mi-cita" className="btn">Buscar otra cita</Link></div>;
  if (!b) return <Loading />;

  const pay = async () => {
    try {
      const { checkout_url: url } = await api.post(`/bookings/${code}/checkout`);
      window.location.assign(url);
    } catch (e) { toast(e.message, 'error'); }
  };

  const isNew = params.get('nueva') || params.get('pago') === 'ok';
  const loyalty = b.client?.loyalty_target ? Math.min(100, ((b.client.visits_count % b.client.loyalty_target) / b.client.loyalty_target) * 100) : 0;

  return (
    <div className="container detail">
      {isNew && b.status !== 'pending' && (
        <div className="detail__hero">
          <span className="detail__check" aria-hidden="true">✓</span>
          <div>
            <h1>¡Reserva confirmada!</h1>
            <p className="muted">Te enviamos el resumen por WhatsApp{b.client ? '' : ''}. Guarda tu código.</p>
          </div>
        </div>
      )}
      {params.get('pago') === 'cancelado' && <div className="alert alert--warning">El pago no se completó. Tu turno sigue apartado unos minutos.</div>}
      {params.get('pago') === 'rechazado' && <div className="alert alert--error">El pago fue rechazado. Puedes intentarlo de nuevo.</div>}

      <article className="ticket">
        <header className="ticket__head">
          <div>
            <p className="eyebrow">Código de cita</p>
            <p className="ticket__code num">{b.code}</p>
          </div>
          <StatusBadge status={b.status} />
        </header>
        <div className="stripe" />

        <div className="ticket__body">
          <div className="ticket__when">
            <p className="ticket__date">{fmtDate(b.appt_date)}</p>
            <p className="ticket__time num">{b.time} – {b.end_time}</p>
            <p className="muted small">{b.branch?.name} · {b.branch?.address}</p>
            <p className="small">Con <strong>{b.barber?.display_name}</strong></p>
          </div>

          <table className="ticket__lines">
            <tbody>
              {b.services.map((s) => (
                <tr key={s.id}><td>{s.name} <span className="muted small">· {s.duration_min} min</span></td><td className="num">{money(s.price)}</td></tr>
              ))}
              {b.discount > 0 && <tr className="ticket__discount"><td>Descuento</td><td className="num">−{money(b.discount)}</td></tr>}
              {b.tip > 0 && <tr><td>Propina</td><td className="num">{money(b.tip)}</td></tr>}
              <tr className="ticket__total"><td>Total</td><td className="num">{money(b.total)}</td></tr>
              <tr><td>Pagado</td><td className="num">{money(b.amount_paid)}</td></tr>
              {b.balance_due > 0 && b.status !== 'cancelled' && (
                <tr className="ticket__due"><td>Saldo a pagar en el local</td><td className="num">{money(b.balance_due)}</td></tr>
              )}
            </tbody>
          </table>

          {b.payments.length > 0 && (
            <ul className="ticket__payments small muted">
              {b.payments.map((p) => (
                <li key={p.id}>
                  {PAYMENT_KIND[p.kind]} · {PAYMENT_METHOD[p.method]} · <span className="num">{money(p.amount)}</span> · {
                    { pending: 'pendiente', succeeded: 'cobrado', failed: 'fallido', refunded: 'reembolsado' }[p.status]
                  }{p.refunded_amount > 0 && p.status !== 'refunded' ? ` (reembolsado ${money(p.refunded_amount)})` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>

        {b.client?.loyalty_target > 0 && (
          <div className="ticket__loyalty">
            <div className="row row--between small">
              <span>Fidelidad · {b.client.visits_count} visitas</span>
              {b.client.rewards_available > 0 && <span className="tag">🎁 {b.client.rewards_available} recompensa(s)</span>}
            </div>
            <div className="bar"><span style={{ width: `${loyalty}%` }} /></div>
          </div>
        )}

        <footer className="ticket__actions">
          {b.status === 'pending' && <button className="btn btn--primary" onClick={pay}>Completar pago</button>}
          {b.policy.can_reschedule && <button className="btn" onClick={() => setModal('reschedule')}>Reprogramar</button>}
          {b.policy.can_cancel && <button className="btn btn--danger" onClick={() => setModal('cancel')}>Cancelar cita</button>}
        </footer>
        {['pending', 'confirmed', 'paid'].includes(b.status) && (
          <p className="ticket__policy small muted">
            {b.policy.can_cancel_free
              ? `Puedes cancelar o reprogramar sin cargo hasta el ${fmtDate(b.policy.free_until.date, { day: 'numeric', month: 'long' })} a las ${b.policy.free_until.time}.`
              : `Ya pasó el plazo de ${b.policy.cancel_window_hours} h: si cancelas, el depósito no es reembolsable.`}
          </p>
        )}
      </article>

      <CancelModal open={modal === 'cancel'} booking={b} onClose={() => setModal(null)} onDone={(r) => { setB(r.booking); setModal(null); toast(r.refunded ? `Cita cancelada. Reembolso: ${money(r.refunded)}` : 'Cita cancelada'); }} />
      <RescheduleModal open={modal === 'reschedule'} booking={b} onClose={() => setModal(null)} onDone={(nb) => { setB(nb); setModal(null); toast('Cita reprogramada'); }} />
    </div>
  );
}

function CancelModal({ open, booking, onClose, onDone }) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { onDone(await api.post(`/bookings/${booking.code}/cancel`, { phone })); } catch (err) { setError(err); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} title="Cancelar cita" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="small">
          {booking.policy.can_cancel_free
            ? 'Estás dentro del plazo: te reembolsamos lo pagado en línea.'
            : 'Fuera de plazo: el depósito no es reembolsable.'}
        </p>
        <Field label="Confirma tu WhatsApp" hint="El mismo con el que reservaste.">
          <input className="input" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <ErrorAlert error={error} />
        <button className="btn btn--danger" disabled={busy}>{busy ? 'Cancelando…' : 'Sí, cancelar mi cita'}</button>
      </form>
    </Modal>
  );
}

function RescheduleModal({ open, booking, onClose, onDone }) {
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(booking.appt_date);
  const [slot, setSlot] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      onDone(await api.post(`/bookings/${booking.code}/reschedule`, { phone, date, start_min: slot.start_min }));
    } catch (err) { setError(err); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} title="Reprogramar cita" onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <p className="small muted">Mismo barbero ({booking.barber?.display_name}) y servicios. Elige un nuevo horario:</p>
        {open && (
          <SlotPicker branchId={booking.branch_id} barberId={booking.barber_id} serviceIds={booking.services.map((s) => s.service_id)}
            date={date} onDateChange={(d) => { setDate(d); setSlot(null); }} value={slot?.start_min} onChange={setSlot} />
        )}
        <Field label="Confirma tu WhatsApp">
          <input className="input" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <ErrorAlert error={error} />
        <button className="btn btn--primary" disabled={busy || !slot}>{busy ? 'Guardando…' : slot ? `Mover al ${fmtDate(date, { day: 'numeric', month: 'short' })} a las ${slot.time}` : 'Elige un horario'}</button>
      </form>
    </Modal>
  );
}
