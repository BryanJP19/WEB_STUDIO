import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { money, toHHMM, toMin, WEEKDAYS } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, PageHeader } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import './Admin.css';

const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Jornada por día: inicio/fin con un descanso opcional ↔ tramos de barber_schedules. */
function toDays(schedules = []) {
  return Object.fromEntries(ORDER.map((w) => {
    const rows = schedules.filter((s) => s.weekday === w).sort((a, b) => a.start_min - b.start_min);
    if (rows.length === 0) return [w, { on: false, start: '09:00', end: '19:00', bStart: '13:00', bEnd: '14:00' }];
    const last = rows[rows.length - 1];
    return [w, {
      on: true,
      start: toHHMM(rows[0].start_min),
      end: toHHMM(last.end_min),
      bStart: rows.length > 1 ? toHHMM(rows[0].end_min) : '',
      bEnd: rows.length > 1 ? toHHMM(rows[1].start_min) : '',
    }];
  }));
}

function toSchedules(days) {
  return ORDER.flatMap((w) => {
    const d = days[w];
    if (!d.on) return [];
    const [s, e] = [toMin(d.start), toMin(d.end)];
    if (d.bStart && d.bEnd && toMin(d.bStart) > s && toMin(d.bEnd) < e && toMin(d.bEnd) > toMin(d.bStart)) {
      return [{ weekday: w, start_min: s, end_min: toMin(d.bStart) }, { weekday: w, start_min: toMin(d.bEnd), end_min: e }];
    }
    return [{ weekday: w, start_min: s, end_min: e }];
  });
}

const EMPTY = {
  display_name: '', branch_id: '', specialty: '', phone: '', bio: '', commission_type: 'percent', commission_value: 40,
  color: '#D4A24C', active: true, email: '', password: '', days: toDays([]),
};

export default function Barbers() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [branches, setBranches] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api.get('/admin/barbers').then(setList).catch(setError);
  useEffect(() => { load(); api.get('/admin/branches').then(setBranches); }, []);

  const open = (b) => {
    setError(null);
    setEditing(b ? { ...EMPTY, ...b, email: b.email ?? '', password: '', days: toDays(b.schedules) } : { ...EMPTY, branch_id: branches[0]?.id ?? '' });
  };

  const save = async (e) => {
    e.preventDefault();
    const { days, id, ...rest } = editing;
    const body = {
      display_name: rest.display_name, branch_id: Number(rest.branch_id), specialty: rest.specialty || null, phone: rest.phone || null,
      bio: rest.bio || null, commission_type: rest.commission_type, commission_value: Number(rest.commission_value),
      color: rest.color, active: rest.active, email: rest.email, password: rest.password, schedules: toSchedules(days),
    };
    try {
      if (id) await api.put(`/admin/barbers/${id}`, body); else await api.post('/admin/barbers', body);
      toast(id ? 'Barbero actualizado' : 'Barbero creado');
      setEditing(null);
      load();
    } catch (err) { setError(err); }
  };

  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const setDay = (w, k, v) => setEditing({ ...editing, days: { ...editing.days, [w]: { ...editing.days[w], [k]: v } } });

  return (
    <>
      <PageHeader eyebrow="Equipo" title="Barberos" actions={<button className="btn btn--primary" onClick={() => open(null)}>+ Nuevo barbero</button>}>
        Especialidad, horario laboral, comisión y acceso al panel.
      </PageHeader>
      {!list ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Barbero</th><th>Sucursal</th><th>Especialidad</th><th>Días</th><th className="right">Comisión</th><th>Acceso</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id} className={b.active ? '' : 'inactive'}>
                  <td style={{ '--c': b.color }}><span className="dot" /><strong>{b.display_name}</strong></td>
                  <td>{b.branch_name}</td>
                  <td className="muted">{b.specialty}</td>
                  <td className="small">{ORDER.filter((w) => b.schedules.some((s) => s.weekday === w)).map((w) => WEEKDAYS[w].slice(0, 2)).join(' ')}</td>
                  <td className="right num">{b.commission_type === 'percent' ? `${b.commission_value}%` : money(b.commission_value)}</td>
                  <td className="small muted">{b.email ?? '—'}</td>
                  <td>{b.active ? <span className="badge badge--success">Activo</span> : <span className="badge badge--muted">Inactivo</span>}</td>
                  <td className="right"><button className="btn btn--sm" onClick={() => open(b)}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(editing)} title={editing?.id ? 'Editar barbero' : 'Nuevo barbero'} onClose={() => setEditing(null)} wide
        footer={<><button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn--primary" form="barber-form">Guardar</button></>}>
        {editing && (
          <form id="barber-form" className="stack" onSubmit={save}>
            <div className="grid-3">
              <Field label="Nombre"><input className="input" required minLength={2} value={editing.display_name} onChange={set('display_name')} /></Field>
              <Field label="Sucursal">
                <select className="select" required value={editing.branch_id} onChange={set('branch_id')}>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Field>
              <Field label="Especialidad"><input className="input" value={editing.specialty ?? ''} onChange={set('specialty')} /></Field>
              <Field label="Teléfono"><input className="input" value={editing.phone ?? ''} onChange={set('phone')} /></Field>
              <Field label="Tipo de comisión">
                <select className="select" value={editing.commission_type} onChange={set('commission_type')}>
                  <option value="percent">Porcentaje del servicio</option><option value="fixed">Monto fijo por servicio</option>
                </select>
              </Field>
              <Field label={editing.commission_type === 'percent' ? 'Comisión (%)' : 'Comisión (monto)'}>
                <input className="input num" type="number" min="0" step="0.5" required value={editing.commission_value} onChange={set('commission_value')} />
              </Field>
              <Field label="Color en agenda"><input className="input" type="color" value={editing.color} onChange={set('color')} /></Field>
              <Field label="Correo de acceso" hint="Para entrar a su agenda"><input className="input" type="email" value={editing.email} onChange={set('email')} /></Field>
              <Field label={editing.id ? 'Nueva contraseña' : 'Contraseña'} hint="Mínimo 8 caracteres. Vacío = sin cambios">
                <input className="input" type="password" minLength={8} autoComplete="new-password" value={editing.password} onChange={set('password')} />
              </Field>
            </div>
            <Field label="Bio"><input className="input" maxLength={500} value={editing.bio ?? ''} onChange={set('bio')} /></Field>
            <label className="check"><input type="checkbox" checked={editing.active} onChange={set('active')} /> Activo (visible para reservas)</label>

            <fieldset className="sched" style={{ border: 0, padding: 0 }}>
              <legend className="field__label" style={{ marginBottom: 'var(--space-2)' }}>Horario laboral</legend>
              <div className="sched__row sched__head"><span /><span>Entrada</span><span>Descanso desde</span><span>Descanso hasta</span><span>Salida</span></div>
              {ORDER.map((w) => {
                const d = editing.days[w];
                return (
                  <div key={w} className="sched__row">
                    <label className="check"><input type="checkbox" checked={d.on} onChange={(e) => setDay(w, 'on', e.target.checked)} />{WEEKDAYS[w]}</label>
                    <input className="input" type="time" step="900" disabled={!d.on} value={d.start} onChange={(e) => setDay(w, 'start', e.target.value)} aria-label={`${WEEKDAYS[w]} entrada`} />
                    <input className="input" type="time" step="900" disabled={!d.on} value={d.bStart} onChange={(e) => setDay(w, 'bStart', e.target.value)} aria-label={`${WEEKDAYS[w]} descanso desde`} />
                    <input className="input" type="time" step="900" disabled={!d.on} value={d.bEnd} onChange={(e) => setDay(w, 'bEnd', e.target.value)} aria-label={`${WEEKDAYS[w]} descanso hasta`} />
                    <input className="input" type="time" step="900" disabled={!d.on} value={d.end} onChange={(e) => setDay(w, 'end', e.target.value)} aria-label={`${WEEKDAYS[w]} salida`} />
                  </div>
                );
              })}
            </fieldset>
            <ErrorAlert error={error} />
          </form>
        )}
      </Modal>
    </>
  );
}
