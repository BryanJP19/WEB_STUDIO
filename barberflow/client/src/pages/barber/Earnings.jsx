import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client.js';
import { addDays, fmtShort, money, startOfWeek, ymd } from '../../utils/format.js';
import { ErrorAlert, Loading, PageHeader } from '../../components/ui.jsx';
import { BarberSelect, useBarberScope } from './useBarberScope.jsx';
import '../admin/Admin.css';

function presets() {
  const today = ymd();
  const d = new Date();
  const monthStart = ymd(new Date(d.getFullYear(), d.getMonth(), 1));
  const prevStart = ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const prevEnd = ymd(new Date(d.getFullYear(), d.getMonth(), 0));
  return {
    today: ['Hoy', today, today],
    week: ['Esta semana', startOfWeek(today), addDays(startOfWeek(today), 6)],
    month: ['Este mes', monthStart, today],
    prev: ['Mes anterior', prevStart, prevEnd],
  };
}

export default function Earnings() {
  const scope = useBarberScope();
  const P = useMemo(presets, []);
  const [period, setPeriod] = useState('month');
  const [range, setRange] = useState({ from: P.month[1], to: P.month[2] });
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!scope.barberId) return;
    setData(null);
    api.get('/staff/earnings', { ...range, barber_id: scope.barberId }).then(setData).catch(setError);
  }, [range, scope.barberId]);

  const pick = (k) => { setPeriod(k); setRange({ from: P[k][1], to: P[k][2] }); };

  return (
    <>
      <PageHeader eyebrow={scope.isAdmin ? 'Comisiones' : 'Mis números'} title="Ganancias" actions={<BarberSelect scope={scope} />}>
        Comisión por servicio de citas completadas + propinas (100% para el barbero).
      </PageHeader>
      <div className="row" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="seg">
          {Object.entries(P).map(([k, [label]]) => (
            <button key={k} className={period === k ? 'is-active' : ''} onClick={() => pick(k)}>{label}</button>
          ))}
        </div>
        <input type="date" className="input" style={{ width: 'auto' }} value={range.from} onChange={(e) => { setPeriod(''); setRange({ ...range, from: e.target.value }); }} aria-label="Desde" />
        <input type="date" className="input" style={{ width: 'auto' }} value={range.to} onChange={(e) => { setPeriod(''); setRange({ ...range, to: e.target.value }); }} aria-label="Hasta" />
      </div>
      <ErrorAlert error={error} />
      {!data ? <Loading /> : (
        <div className="stack">
          <div className="kpis">
            <div className="kpi kpi--accent"><span>Total a cobrar</span><strong className="num">{money(data.totals.earnings)}</strong></div>
            <div className="kpi"><span>Comisiones</span><strong className="num">{money(data.totals.commission)}</strong></div>
            <div className="kpi"><span>Propinas</span><strong className="num">{money(data.totals.tips)}</strong></div>
            <div className="kpi"><span>Citas atendidas</span><strong className="num">{data.totals.appointments}</strong><small className="muted">{money(data.totals.gross)} facturado</small></div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <section className="stack">
              <h2 className="card__title">Por servicio</h2>
              {data.by_service.length === 0 ? <div className="empty small">Sin servicios completados.</div> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Servicio</th><th className="right">Veces</th><th className="right">Facturado</th><th className="right">Comisión</th></tr></thead>
                    <tbody>
                      {data.by_service.map((s) => (
                        <tr key={s.service}><td>{s.service}</td><td className="right num">{s.count}</td><td className="right num">{money(s.gross)}</td><td className="right num">{money(s.commission)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <section className="stack">
              <h2 className="card__title">Historial de citas atendidas</h2>
              {data.history.length === 0 ? <div className="empty small">Nada en este periodo.</div> : (
                <div className="table-wrap" style={{ maxHeight: 480, overflowY: 'auto' }}>
                  <table className="table">
                    <thead><tr><th>Fecha</th><th>Cliente</th><th className="right">Comisión</th><th className="right">Propina</th></tr></thead>
                    <tbody>
                      {data.history.map((h) => (
                        <tr key={h.appointment_id}>
                          <td className="num">{fmtShort(h.appt_date)} {h.time}</td>
                          <td>{h.client_name}<div className="small muted">{h.services.map((s) => s.name).join(' + ')}</div></td>
                          <td className="right num">{money(h.commission)}</td>
                          <td className="right num">{h.tip ? money(h.tip) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
