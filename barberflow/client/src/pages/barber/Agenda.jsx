import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { addDays, fmtDate, fmtShort, money, parseYmd, startOfWeek, STATUS, toHHMM, ymd } from '../../utils/format.js';
import { ErrorAlert, Loading, PageHeader, StatusBadge } from '../../components/ui.jsx';
import AppointmentDrawer from './AppointmentDrawer.jsx';
import './Agenda.css';

const PX = 1.15; // píxeles por minuto en la línea de tiempo

/** Reparte citas solapadas en carriles para que no se tapen. */
function lanes(items) {
  const sorted = [...items].sort((a, b) => a.start_min - b.start_min);
  const ends = [];
  const placed = sorted.map((it) => {
    let lane = ends.findIndex((e) => e <= it.start_min);
    if (lane === -1) { lane = ends.length; ends.push(0); }
    ends[lane] = it.end_min;
    return { ...it, lane };
  });
  return placed.map((p) => ({ ...p, lanes: ends.length }));
}

export default function Agenda() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [view, setView] = useState(() => (window.innerWidth < 720 ? 'list' : 'day'));
  const [date, setDate] = useState(ymd());
  const [barbers, setBarbers] = useState([]);
  const [barberId, setBarberId] = useState(isAdmin ? '' : user.barber_id);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [openId, setOpenId] = useState(null);

  const range = useMemo(() => {
    if (view === 'week') { const from = startOfWeek(date); return { from, to: addDays(from, 6) }; }
    return { from: date, to: date };
  }, [view, date]);

  useEffect(() => {
    if (isAdmin) api.get('/admin/barbers').then((b) => setBarbers(b.filter((x) => x.active))).catch(setError);
    else api.get('/staff/profile').then((b) => setBarbers([{ ...b, schedules: b.schedules }])).catch(setError);
  }, [isAdmin]);

  const load = useCallback(async () => {
    try {
      const appts = await api.get('/staff/agenda', { ...range, barber_id: barberId || undefined });
      const ids = barberId ? [barberId] : barbers.map((b) => b.id);
      const blocks = (await Promise.all(ids.map((id) => api.get('/staff/blocks', { ...range, barber_id: id })))).flat();
      setData({ appts, blocks });
      setError(null);
    } catch (e) { setError(e); }
  }, [range, barberId, barbers]);

  useEffect(() => { if (barbers.length || !isAdmin) load(); }, [load, barbers.length, isAdmin]);

  const step = view === 'week' ? 7 : 1;
  const visibleBarbers = barberId ? barbers.filter((b) => b.id === Number(barberId)) : barbers;
  const days = view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(range.from, i)) : [date];

  // Rango horario visible: jornada más temprana/tardía de los barberos mostrados (por defecto 08–20).
  const [minH, maxH] = useMemo(() => {
    const sch = visibleBarbers.flatMap((b) => b.schedules ?? []);
    if (!sch.length) return [8, 20];
    return [Math.floor(Math.min(...sch.map((s) => s.start_min)) / 60), Math.ceil(Math.max(...sch.map((s) => s.end_min)) / 60)];
  }, [visibleBarbers]);
  const startMin = minH * 60;
  const height = (maxH - minH) * 60 * PX;

  const columns = view === 'week'
    ? days.map((d) => ({ key: d, title: fmtShort(d), filter: (x) => (x.appt_date ?? x.block_date) === d }))
    : visibleBarbers.map((b) => ({ key: b.id, title: b.display_name, color: b.color, filter: (x) => x.barber_id === b.id }));

  const totals = data && {
    count: data.appts.filter((a) => !['cancelled', 'no_show'].includes(a.status)).length,
    revenue: data.appts.filter((a) => a.status !== 'cancelled').reduce((s, a) => s + Number(a.total), 0),
  };
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <>
      <PageHeader eyebrow={isAdmin ? 'Administración' : 'Mi agenda'} title={view === 'week' ? `Semana del ${fmtDate(range.from, { day: 'numeric', month: 'long' })}` : fmtDate(date)}>
        {totals && `${totals.count} citas activas · ${money(totals.revenue)} agendados`}
      </PageHeader>

      <div className="agenda__toolbar">
        <div className="seg" role="tablist" aria-label="Vista">
          {[['day', 'Día'], ['week', 'Semana'], ['list', 'Lista']].map(([v, l]) => (
            <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'is-active' : ''} onClick={() => setView(v)}>{l}</button>
          ))}
        </div>
        <div className="row">
          <button className="btn btn--sm" onClick={() => setDate(addDays(date, -step))} aria-label="Anterior">←</button>
          <button className="btn btn--sm" onClick={() => setDate(ymd())}>Hoy</button>
          <button className="btn btn--sm" onClick={() => setDate(addDays(date, step))} aria-label="Siguiente">→</button>
          <input type="date" className="input agenda__date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Ir a fecha" />
        </div>
        {isAdmin && (
          <select className="select agenda__barber" value={barberId} onChange={(e) => setBarberId(e.target.value ? Number(e.target.value) : '')} aria-label="Barbero">
            <option value="">Todos los barberos</option>
            {barbers.map((b) => <option key={b.id} value={b.id}>{b.display_name}</option>)}
          </select>
        )}
      </div>

      <div className="legend small">
        {Object.entries(STATUS).map(([k, s]) => <span key={k} className={`legend__item tone-${s.tone}`}>{s.label}</span>)}
        <span className="legend__item legend__block">Bloqueo</span>
      </div>

      <ErrorAlert error={error} />
      {!data ? <Loading /> : view === 'list' ? (
        <AgendaList appts={data.appts} onOpen={setOpenId} showBarber={isAdmin && !barberId} multiDay={false} />
      ) : (
        <div className="timeline" style={{ '--cols': columns.length || 1 }}>
          <div className="timeline__hours" style={{ height }}>
            {Array.from({ length: maxH - minH + 1 }, (_, i) => (
              <span key={i} style={{ top: i * 60 * PX }} className="num">{String(minH + i).padStart(2, '0')}:00</span>
            ))}
          </div>
          <div className="timeline__cols">
            {columns.map((col) => (
              <div key={col.key} className="timeline__col">
                <div className="timeline__head" style={col.color ? { borderTopColor: col.color } : undefined}>{col.title}</div>
                <div className="timeline__body" style={{ height }}>
                  {Array.from({ length: maxH - minH }, (_, i) => <span key={i} className="timeline__line" style={{ top: i * 60 * PX }} />)}
                  {(view === 'week' ? col.key === ymd() : date === ymd()) && nowMin > startMin && nowMin < maxH * 60 && (
                    <span className="timeline__now" style={{ top: (nowMin - startMin) * PX }} />
                  )}
                  {data.blocks.filter(col.filter).map((b) => (
                    <div key={`b${b.id}`} className="timeline__block" style={{ top: (b.start_min - startMin) * PX, height: (b.end_min - b.start_min) * PX }}>
                      <span>{b.reason || 'Bloqueado'}</span>
                    </div>
                  ))}
                  {lanes(data.appts.filter(col.filter)).map((a) => (
                    <button
                      key={a.id}
                      className={`appt tone-${STATUS[a.status].tone} ${['cancelled', 'no_show'].includes(a.status) ? 'appt--off' : ''} ${(a.end_min - a.start_min) * PX < 48 ? 'appt--compact' : ''}`}
                      style={{
                        top: (a.start_min - startMin) * PX,
                        height: Math.max(22, (a.end_min - a.start_min) * PX - 2),
                        left: `calc(${(a.lane / a.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / a.lanes}% - 4px)`,
                      }}
                      onClick={() => setOpenId(a.id)}
                      title={`${a.time} ${a.client_name} · ${a.services.join(', ')}`}
                    >
                      <span className="appt__time num">{a.time}</span>
                      <strong className="appt__client">{a.client_name}</strong>
                      <span className="appt__svc">{a.services.join(' + ')}</span>
                      {view === 'week' && isAdmin && !barberId && <span className="appt__svc">{a.barber_name}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <AppointmentDrawer id={openId} onClose={() => setOpenId(null)} onChanged={load} />
    </>
  );
}

function AgendaList({ appts, onOpen, showBarber }) {
  if (appts.length === 0) return <div className="empty">No hay citas en este periodo.</div>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr><th>Hora</th><th>Cliente</th><th>Servicios</th>{showBarber && <th>Barbero</th>}<th>Estado</th><th className="right">Total</th><th className="right">Saldo</th></tr>
        </thead>
        <tbody>
          {appts.map((a) => (
            <tr key={a.id} onClick={() => onOpen(a.id)} style={{ cursor: 'pointer' }}>
              <td className="num">{parseYmd(a.appt_date).toLocaleDateString('es', { day: 'numeric', month: 'short' })} {a.time}–{toHHMM(a.end_min)}</td>
              <td><strong>{a.client_name}</strong> {a.client_tags && a.client_tags.split(',').map((t) => <span key={t} className="tag">{t}</span>)}</td>
              <td className="small">{a.services.join(' + ')}</td>
              {showBarber && <td>{a.barber_name}</td>}
              <td><StatusBadge status={a.status} /></td>
              <td className="right num">{money(a.total)}</td>
              <td className="right num">{a.balance_due > 0 && a.status !== 'cancelled' ? money(a.balance_due) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
