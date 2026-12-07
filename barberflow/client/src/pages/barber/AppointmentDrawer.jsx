import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDate, money, PAYMENT_KIND, PAYMENT_METHOD } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, StatusBadge } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import SlotPicker from '../../components/SlotPicker.jsx';

const ACTIONS = {
  confirmed: ['Confirmar', 'btn--primary'],
  in_chair: ['Pasar a silla', 'btn--primary'],
  completed: ['Completar', 'btn--primary'],
  paid: ['Marcar pagada', ''],
  no_show: ['No-show', 'btn--danger'],
  cancelled: ['Cancelar', 'btn--danger'],
};

/** Ficha de una cita para el personal: estado, cobros en local, ficha de estilo y reprogramación. */
export default function AppointmentDrawer({ id, onClose, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const [a, setA] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState({ amount: '', method: 'cash', kind: 'balance' });
  const [notes, setNotes] = useState(null);
  const [moving, setMoving] = useState(null); // { date, slot }

  useEffect(() => {
    setA(null); setError(null); setMoving(null);
    if (!id) return;
    api.get(`/staff/appointments/${id}`).then((r) => {
      setA(r);
      setNotes({ hair_type: r.client.hair_type ?? '', style_notes: r.client.style_notes ?? '', preferences: r.client.preferences ?? '' });
      setPay((p) => ({ ...p, amount: r.balance_due > 0 ? String(r.balance_due) : '' }));
    }).catch(setError);
  }, [id]);

  const run = async (fn, msg) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (r?.id) setA(r);
      toast(msg);
      onChanged?.();
    } catch (e) { setError(e); } finally { setBusy(false); }
  };

  const changeStatus = (status) => {
    let refund;
    if (status === 'cancelled') {
      if (!window.confirm('¿Cancelar esta cita? Se avisará al cliente.')) return;
      refund = a.amount_paid > 0 ? window.confirm('¿Reembolsar lo pagado en línea? (Aceptar = reembolsar, Cancelar = retener depósito)') : true;
    }
    run(() => api.patch(`/staff/appointments/${a.id}/status`, { status, refund }), `Estado: ${status}`);
  };

  return (
    <Modal open={Boolean(id)} title={a ? `${a.client.name} · ${a.time}` : 'Cita'} onClose={onClose} wide>
      {!a ? (error ? <ErrorAlert error={error} /> : <Loading />) : (
        <div className="drawer">
          <div className="drawer__top">
            <div>
              <p className="small muted">{fmtDate(a.appt_date)} · {a.time}–{a.end_time} · {a.barber.display_name}</p>
              <p className="small muted num">{a.code} · {a.client.phone}{a.client.email ? ` · ${a.client.email}` : ''}</p>
            </div>
            <StatusBadge status={a.status} />
          </div>

          {a.allowed_transitions.length > 0 && (
            <div className="row">
              {a.allowed_transitions.map((s) => (
                <button key={s} className={`btn btn--sm ${ACTIONS[s][1]}`} disabled={busy} onClick={() => changeStatus(s)}>{ACTIONS[s][0]}</button>
              ))}
              {['confirmed', 'paid'].includes(a.status) && (
                <button className="btn btn--sm btn--ghost" onClick={() => setMoving({ date: a.appt_date, slot: null })}>Reprogramar</button>
              )}
            </div>
          )}
          <ErrorAlert error={error} />

          {moving && (
            <section className="drawer__section">
              <h3>Nuevo horario</h3>
              <SlotPicker branchId={a.branch_id} barberId={a.barber_id} serviceIds={a.services.map((s) => s.service_id)} days={14}
                date={moving.date} onDateChange={(d) => setMoving({ date: d, slot: null })} value={moving.slot?.start_min}
                onChange={(slot) => setMoving((m) => ({ ...m, slot }))} />
              <div className="row">
                <button className="btn btn--primary btn--sm" disabled={!moving.slot || busy}
                  onClick={() => run(() => api.post(`/staff/appointments/${a.id}/reschedule`, { date: moving.date, start_min: moving.slot.start_min }), 'Cita reprogramada').then(() => setMoving(null))}>
                  Guardar
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => setMoving(null)}>Cancelar</button>
              </div>
            </section>
          )}

          <div className="grid-2">
            <section className="drawer__section">
              <h3>Servicios y pagos</h3>
              <ul className="drawer__lines small">
                {a.services.map((s) => <li key={s.id}><span>{s.name}</span><span className="num">{money(s.price)}</span></li>)}
                {a.discount > 0 && <li className="ok"><span>Descuento</span><span className="num">−{money(a.discount)}</span></li>}
                {a.tip > 0 && <li><span>Propina</span><span className="num">{money(a.tip)}</span></li>}
                <li className="strong"><span>Total</span><span className="num">{money(a.total)}</span></li>
                <li><span>Pagado</span><span className="num">{money(a.amount_paid)}</span></li>
                {a.balance_due > 0 && <li className="due"><span>Saldo</span><span className="num">{money(a.balance_due)}</span></li>}
              </ul>
              {a.payments.length > 0 && (
                <ul className="drawer__payments small muted">
                  {a.payments.map((p) => <li key={p.id}>{PAYMENT_KIND[p.kind]} · {PAYMENT_METHOD[p.method]} · {money(p.amount)} · {p.status}</li>)}
                </ul>
              )}
              {!['cancelled', 'no_show', 'pending'].includes(a.status) && (
                <form className="drawer__pay" onSubmit={(e) => {
                  e.preventDefault();
                  run(() => api.post(`/staff/appointments/${a.id}/payments`, { ...pay, amount: Number(pay.amount) }), 'Pago registrado');
                }}>
                  <p className="small"><strong>Registrar cobro en el local</strong></p>
                  <div className="row">
                    <input className="input num" type="number" min="1" step="0.01" required placeholder="Monto" value={pay.amount}
                      onChange={(e) => setPay({ ...pay, amount: e.target.value })} aria-label="Monto" />
                    <select className="select" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} aria-label="Método">
                      <option value="cash">Efectivo</option><option value="card_pos">Tarjeta en local</option><option value="transfer">Transferencia</option>
                    </select>
                    <select className="select" value={pay.kind} onChange={(e) => setPay({ ...pay, kind: e.target.value })} aria-label="Concepto">
                      <option value="balance">Saldo</option><option value="tip">Propina</option>
                    </select>
                    <button className="btn btn--sm" disabled={busy}>Registrar</button>
                  </div>
                </form>
              )}
              {a.notes && <p className="small"><strong>Nota del cliente:</strong> {a.notes}</p>}
            </section>

            <section className="drawer__section">
              <div className="row row--between">
                <h3>Ficha de estilo</h3>
                <span>{a.client.tags && a.client.tags.split(',').map((t) => <span key={t} className="tag">{t}</span>)}</span>
              </div>
              <p className="small muted">{a.client.visits_count} visitas · {a.client.rewards_available} recompensa(s)</p>
              {notes && (
                <form className="stack" onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => { await api.patch(`/staff/clients/${a.client.id}`, notes); }, 'Ficha guardada');
                }}>
                  <Field label="Tipo de cabello"><input className="input" value={notes.hair_type} onChange={(e) => setNotes({ ...notes, hair_type: e.target.value })} /></Field>
                  <Field label="Notas técnicas" hint="Máquina, degradado, largo, línea…">
                    <textarea className="textarea" value={notes.style_notes} onChange={(e) => setNotes({ ...notes, style_notes: e.target.value })} />
                  </Field>
                  <Field label="Preferencias"><input className="input" value={notes.preferences} onChange={(e) => setNotes({ ...notes, preferences: e.target.value })} /></Field>
                  <button className="btn btn--sm" disabled={busy}>Guardar ficha</button>
                </form>
              )}
              {user.role === 'admin' && <p className="small muted">Historial completo en Clientes.</p>}
            </section>
          </div>
        </div>
      )}
    </Modal>
  );
}
