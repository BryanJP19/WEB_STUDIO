import { useState } from 'react';
import { api } from '../../api/client.js';
import { fmtDate, toHHMM } from '../../utils/format.js';
import { ErrorAlert, Field } from '../../components/ui.jsx';

const HOURS = Array.from({ length: 24 }, (_, i) => 480 + i * 30).filter((m) => m <= 1260);

/** Si no hay cupo, el cliente se suma a la lista de espera y le avisamos si se libera un turno. */
export default function WaitlistForm({ branchId, barberId, serviceIds, date }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', from: 540, to: 1140 });
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (done) {
    return (
      <div className="alert alert--success">
        ¡Listo! Estás en la lista de espera para el {fmtDate(date)}. Te escribiremos por WhatsApp si se libera un turno.
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/waitlist', {
        branch_id: branchId, barber_id: barberId, service_ids: serviceIds, date,
        from_min: Number(form.from), to_min: Number(form.to),
        client: { name: form.name, phone: form.phone, email: form.email || null },
      });
      setDone(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="waitlist card stack" onSubmit={submit}>
      <div>
        <p className="eyebrow">Lista de espera</p>
        <h3>¿Sin cupo? Te avisamos si se libera</h3>
      </div>
      <div className="grid-2">
        <Field label="Desde">
          <select className="select" value={form.from} onChange={set('from')}>
            {HOURS.map((m) => <option key={m} value={m}>{toHHMM(m)}</option>)}
          </select>
        </Field>
        <Field label="Hasta">
          <select className="select" value={form.to} onChange={set('to')}>
            {HOURS.map((m) => <option key={m} value={m}>{toHHMM(m)}</option>)}
          </select>
        </Field>
        <Field label="Nombre"><input className="input" required minLength={2} value={form.name} onChange={set('name')} /></Field>
        <Field label="WhatsApp"><input className="input" required inputMode="tel" value={form.phone} onChange={set('phone')} /></Field>
      </div>
      <ErrorAlert error={error} />
      <button className="btn btn--primary" disabled={busy}>{busy ? 'Enviando…' : 'Unirme a la lista de espera'}</button>
    </form>
  );
}
