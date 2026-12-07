import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { addDays, ymd, parseYmd } from '../utils/format.js';
import { ErrorAlert } from './ui.jsx';
import './SlotPicker.css';

const GROUPS = [
  ['Mañana', 0, 720],
  ['Tarde', 720, 1020],
  ['Noche', 1020, 1440],
];

/**
 * Tira de fechas + horarios libres reales (consulta /public/availability).
 * Devuelve el slot elegido con los barberos libres a esa hora.
 */
export default function SlotPicker({ branchId, barberId, serviceIds, date, onDateChange, value, onChange, days = 21, onEmpty }) {
  const [state, setState] = useState({ loading: true, slots: [], error: null });
  const today = ymd();
  const dates = Array.from({ length: days }, (_, i) => addDays(today, i));
  const key = serviceIds.join(',');

  useEffect(() => {
    if (!date || !key) return;
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.get('/public/availability', { branch_id: branchId, barber_id: barberId || 'any', date, service_ids: key })
      .then((r) => alive && setState({ loading: false, slots: r.slots, error: null }))
      .catch((error) => alive && setState({ loading: false, slots: [], error }));
    return () => { alive = false; };
  }, [branchId, barberId, date, key]);

  useEffect(() => {
    if (!state.loading && !state.error) onEmpty?.(state.slots.length === 0);
  }, [state, onEmpty]);

  return (
    <div className="slots">
      <div className="slots__dates" role="listbox" aria-label="Fecha">
        {dates.map((d) => {
          const dt = parseYmd(d);
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={d === date}
              className={`slots__date ${d === date ? 'is-active' : ''}`}
              onClick={() => onDateChange(d)}
            >
              <span className="slots__dow">{d === today ? 'Hoy' : dt.toLocaleDateString('es', { weekday: 'short' })}</span>
              <span className="slots__day num">{dt.getDate()}</span>
              <span className="slots__month">{dt.toLocaleDateString('es', { month: 'short' })}</span>
            </button>
          );
        })}
      </div>

      <ErrorAlert error={state.error} />
      {state.loading ? (
        <div className="slots__skeleton" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>
      ) : state.slots.length === 0 && !state.error ? (
        <div className="empty small">No hay horarios libres este día.</div>
      ) : (
        GROUPS.map(([label, from, to]) => {
          const group = state.slots.filter((s) => s.start_min >= from && s.start_min < to);
          if (group.length === 0) return null;
          return (
            <section key={label} className="slots__group">
              <h4 className="slots__label">{label}</h4>
              <div className="slots__grid">
                {group.map((s) => (
                  <button
                    key={s.start_min}
                    type="button"
                    className={`slots__slot num ${value === s.start_min ? 'is-active' : ''}`}
                    aria-pressed={value === s.start_min}
                    onClick={() => onChange(s)}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
