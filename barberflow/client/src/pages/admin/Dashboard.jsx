import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { fmtDate, fmtShort, money, parseYmd, ymd } from '../../utils/format.js';
import { ErrorAlert, Loading, PageHeader, StatusBadge } from '../../components/ui.jsx';
import './Admin.css';

export default function Dashboard() {
  const [date, setDate] = useState(ymd());
  const [m, setM] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { setM(null); api.get('/admin/metrics', { date }).then(setM).catch(setError); }, [date]);

  if (error) return <ErrorAlert error={error} />;
  if (!m) return <Loading />;

  const daysInMonth = new Date(parseYmd(date).getFullYear(), parseYmd(date).getMonth() + 1, 0).getDate();
  const monthPrefix = date.slice(0, 8);
  const byDay = Object.fromEntries(m.daily_revenue.map((d) => [d.appt_date, Number(d.revenue)]));
  const series = Array.from({ length: daysInMonth }, (_, i) => {
    const d = `${monthPrefix}${String(i + 1).padStart(2, '0')}`;
    return { d, v: byDay[d] ?? 0 };
  });
  const max = Math.max(1, ...series.map((s) => s.v));
  const maxRev = Math.max(1, ...m.barber_performance.map((b) => Number(b.revenue)));

  return (
    <>
      <PageHeader eyebrow="Panel" title={fmtDate(date)} actions={
        <input type="date" className="input" style={{ width: 'auto' }} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Fecha" />
      }>
        Ingresos = pagos cobrados (en línea y en local) de citas de la fecha.
      </PageHeader>

      <div className="stack">
        <div className="kpis">
          <div className="kpi kpi--accent"><span>Ingresos del día</span><strong className="num">{money(m.revenue_day)}</strong><small className="muted">{m.appointments_day} citas · {m.completed_day} completadas</small></div>
          <div className="kpi"><span>Ingresos del mes</span><strong className="num">{money(m.revenue_month)}</strong></div>
          <div className="kpi"><span>Completadas (mes)</span><strong className="num">{m.completed_month}</strong><small className="muted">{m.cancelled_month} canceladas</small></div>
          <div className={`kpi ${m.no_show_rate > 10 ? 'kpi--danger' : ''}`}><span>No-show (mes)</span><strong className="num">{m.no_show_rate}%</strong><small className="muted">de citas cerradas</small></div>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card">
            <h2 className="card__title">Ingresos diarios del mes</h2>
            <div className="chart" role="img" aria-label="Ingresos por día del mes">
              {series.map((s) => (
                <div key={s.d} className={`chart__bar ${s.d === ymd() ? 'is-today' : ''}`} title={`${fmtShort(s.d)}: ${money(s.v)}`}>
                  <span style={{ height: `${(s.v / max) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="chart__axis num"><span>1</span><span>{Math.ceil(daysInMonth / 2)}</span><span>{daysInMonth}</span></div>
          </section>

          <section className="card">
            <h2 className="card__title">Rendimiento por barbero (mes)</h2>
            <div className="perf">
              {m.barber_performance.map((b) => (
                <div key={b.barber_id} className="perf__row" style={{ '--c': b.color }}>
                  <span><span className="dot" />{b.display_name.split(' ')[0]}</span>
                  <div className="perf__track"><span style={{ width: `${(Number(b.revenue) / maxRev) * 100}%` }} /></div>
                  <span className="num small">{money(b.revenue)} · {b.completed} citas</span>
                </div>
              ))}
            </div>
            <div className="table-wrap" style={{ marginTop: 'var(--space-4)' }}>
              <table className="table">
                <thead><tr><th>Barbero</th><th className="right">Comisión</th><th className="right">Propinas</th></tr></thead>
                <tbody>
                  {m.barber_performance.map((b) => (
                    <tr key={b.barber_id}><td>{b.display_name}</td><td className="right num">{money(b.commission)}</td><td className="right num">{money(b.tips)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="card">
          <div className="row row--between">
            <h2 className="card__title">Próximas citas</h2>
            <Link to="/admin/agenda" className="btn btn--sm">Abrir agenda</Link>
          </div>
          {m.upcoming.length === 0 ? <div className="empty small">No hay citas próximas.</div> : (
            <ul className="upcoming">
              {m.upcoming.map((a) => (
                <li key={a.id}>
                  <span className="num muted">{a.appt_date === ymd() ? 'Hoy' : fmtShort(a.appt_date)} {a.time}</span>
                  <span><strong>{a.client_name}</strong> <span className="muted">con {a.barber_name}</span></span>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
