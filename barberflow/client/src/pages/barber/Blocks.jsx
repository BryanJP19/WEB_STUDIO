import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { addDays, fmtDate, toHHMM, toMin, ymd } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, PageHeader } from '../../components/ui.jsx';
import { BarberSelect, useBarberScope } from './useBarberScope.jsx';

const PRESETS = [
  ['Almuerzo', '13:00', '14:00'],
  ['Descanso', '16:00', '16:30'],
  ['Día completo', '00:00', '23:59'],
];

export default function Blocks() {
  const scope = useBarberScope();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ date: ymd(), start: '13:00', end: '14:00', reason: 'Almuerzo' });
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (!scope.barberId) return;
    api.get('/staff/blocks', { from: ymd(), to: addDays(ymd(), 60), barber_id: scope.barberId }).then(setList).catch(setError);
  }, [scope.barberId]);
  useEffect(load, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/staff/blocks', {
        barber_id: scope.barberId, date: form.date, start_min: toMin(form.start), end_min: Math.min(1440, toMin(form.end) + (form.end === '23:59' ? 1 : 0)), reason: form.reason,
      });
      toast('Bloqueo creado');
      load();
    } catch (err) { setError(err); }
  };

  const remove = async (id) => {
    await api.del(`/staff/blocks/${id}`);
    toast('Bloqueo eliminado');
    load();
  };

  return (
    <>
      <PageHeader eyebrow="Agenda" title="Bloqueos de horario" actions={<BarberSelect scope={scope} />}>
        Almuerzos, descansos y ausencias. Nadie podrá reservar en esos intervalos.
      </PageHeader>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <form className="card stack" onSubmit={submit}>
          <h2 className="card__title">Nuevo bloqueo</h2>
          <div className="row">
            {PRESETS.map(([label, s, e]) => (
              <button key={label} type="button" className="btn btn--sm" onClick={() => setForm({ ...form, start: s, end: e, reason: label })}>{label}</button>
            ))}
          </div>
          <Field label="Fecha"><input type="date" className="input" required min={ymd()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <div className="grid-2">
            <Field label="Desde"><input type="time" className="input" required step="900" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></Field>
            <Field label="Hasta"><input type="time" className="input" required step="900" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></Field>
          </div>
          <Field label="Motivo"><input className="input" maxLength={160} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
          <ErrorAlert error={error} />
          <button className="btn btn--primary">Bloquear horario</button>
        </form>

        <section className="stack">
          <h2 className="card__title">Próximos 60 días</h2>
          {!list ? <Loading /> : list.length === 0 ? <div className="empty small">Sin bloqueos.</div> : (
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {list.map((b) => (
                    <tr key={b.id}>
                      <td>{fmtDate(b.block_date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                      <td className="num">{toHHMM(b.start_min)}–{toHHMM(b.end_min)}</td>
                      <td className="muted">{b.reason}</td>
                      <td className="right"><button className="btn btn--ghost btn--sm" onClick={() => remove(b.id)} aria-label="Eliminar bloqueo">Eliminar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
