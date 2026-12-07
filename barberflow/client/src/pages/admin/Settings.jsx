import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ErrorAlert, Field, Loading, PageHeader } from '../../components/ui.jsx';
import './Admin.css';

const BOOL = ['deposit_required', 'allow_pay_in_store', 'reminder_24h', 'reminder_2h'];

export default function Settings() {
  const toast = useToast();
  const { reload } = useConfig();
  const [s, setS] = useState(null);
  const [error, setError] = useState(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    api.get('/admin/settings').then((raw) => {
      setS(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, BOOL.includes(k) ? v === 'true' : v])));
    }).catch(setError);
  }, []);

  if (!s) return error ? <ErrorAlert error={error} /> : <Loading />;
  const set = (k) => (e) => setS({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await api.put('/admin/settings', s);
      toast('Ajustes guardados');
      reload();
    } catch (err) { setError(err); }
  };

  const runJobs = async () => {
    setRunning(true);
    try {
      const r = await api.post('/jobs/run');
      toast(r.skipped ? 'Ya hay una ejecución en curso' : `Recordatorios: ${r.reminders_sent} · reservas expiradas: ${r.expired_holds} · avisos de espera: ${r.waitlist_notified}`, 'info');
    } finally { setRunning(false); }
  };

  return (
    <>
      <PageHeader eyebrow="Configuración" title="Ajustes del negocio" />
      <form className="stack" onSubmit={save} style={{ maxWidth: 820 }}>
        <section className="card stack">
          <h2 className="card__title">General</h2>
          <Field label="Nombre del negocio"><input className="input" required value={s.business_name} onChange={set('business_name')} /></Field>
          <Field label="Opciones de propina (%)" hint="Separadas por coma, ej.: 5,10,15"><input className="input num" value={s.tip_options} onChange={set('tip_options')} /></Field>
        </section>

        <section className="card stack">
          <h2 className="card__title">Control de no-shows y cancelaciones</h2>
          <label className="check"><input type="checkbox" checked={s.deposit_required} onChange={set('deposit_required')} /> Exigir depósito en línea para reservar</label>
          <label className="check"><input type="checkbox" checked={s.allow_pay_in_store} onChange={set('allow_pay_in_store')} /> Permitir “pagar en el local” (si no se exige depósito)</label>
          <div className="grid-3">
            <Field label="Tipo de depósito">
              <select className="select" value={s.deposit_type} onChange={set('deposit_type')}>
                <option value="percent">Porcentaje del total</option><option value="fixed">Monto fijo</option>
              </select>
            </Field>
            <Field label={s.deposit_type === 'percent' ? 'Depósito (%)' : 'Depósito (monto)'}><input className="input num" type="number" min="0" value={s.deposit_value} onChange={set('deposit_value')} /></Field>
            <Field label="Ventana sin cargo (horas)" hint="Cancelar/reprogramar gratis hasta X h antes"><input className="input num" type="number" min="0" max="168" value={s.cancel_window_hours} onChange={set('cancel_window_hours')} /></Field>
          </div>
        </section>

        <section className="card stack">
          <h2 className="card__title">Fidelidad</h2>
          <div className="grid-2">
            <Field label="Visitas para una recompensa" hint="0 = desactivado"><input className="input num" type="number" min="0" value={s.loyalty_target_visits} onChange={set('loyalty_target_visits')} /></Field>
            <Field label="Descuento de la recompensa (%)"><input className="input num" type="number" min="0" max="100" value={s.loyalty_reward_percent} onChange={set('loyalty_reward_percent')} /></Field>
          </div>
        </section>

        <section className="card stack">
          <h2 className="card__title">Recordatorios automáticos</h2>
          <label className="check"><input type="checkbox" checked={s.reminder_24h} onChange={set('reminder_24h')} /> 24 horas antes (WhatsApp + correo)</label>
          <label className="check"><input type="checkbox" checked={s.reminder_2h} onChange={set('reminder_2h')} /> 2 horas antes</label>
          <div className="row">
            <button type="button" className="btn btn--sm" disabled={running} onClick={runJobs}>{running ? 'Ejecutando…' : 'Ejecutar tareas ahora'}</button>
            <span className="small muted">Envía recordatorios pendientes, libera reservas sin pagar y revisa la lista de espera.</span>
          </div>
        </section>

        <ErrorAlert error={error} />
        <div><button className="btn btn--primary btn--lg">Guardar ajustes</button></div>
      </form>
    </>
  );
}
