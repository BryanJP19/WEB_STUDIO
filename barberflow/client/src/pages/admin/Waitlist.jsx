import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtShort, toHHMM } from '../../utils/format.js';
import { ErrorAlert, Loading, PageHeader } from '../../components/ui.jsx';
import './Admin.css';

const LABELS = { waiting: ['En espera', 'warning'], notified: ['Avisado', 'info'], booked: ['Reservó', 'success'], expired: ['Expirado', 'muted'], cancelled: ['Descartado', 'muted'] };

export default function Waitlist() {
  const toast = useToast();
  const [status, setStatus] = useState('waiting');
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api.get('/admin/waitlist', { status }).then(setList).catch(setError);
  useEffect(() => { setList(null); load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const notify = async (id) => {
    const r = await api.post(`/admin/waitlist/${id}/notify`);
    toast(r.notified ? 'Aviso enviado: hay un turno libre en su rango' : 'Todavía no hay turnos libres en su rango', r.notified ? 'success' : 'info');
    load();
  };
  const discard = async (id) => { await api.patch(`/admin/waitlist/${id}`, { status: 'cancelled' }); load(); };

  return (
    <>
      <PageHeader eyebrow="Demanda" title="Lista de espera">
        Cuando se libera un turno avisamos automáticamente al primero en la fila que encaje. También puedes avisar a mano.
      </PageHeader>
      <div className="toolbar">
        <div className="seg">
          {Object.entries(LABELS).map(([k, [l]]) => <button key={k} className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>{l}</button>)}
        </div>
      </div>
      <ErrorAlert error={error} />
      {!list ? <Loading /> : list.length === 0 ? <div className="empty">Nadie en esta lista.</div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Cliente</th><th>Fecha deseada</th><th>Rango</th><th>Barbero</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id}>
                  <td><strong>{w.client_name}</strong><div className="small muted num">{w.client_phone}</div></td>
                  <td>{fmtShort(w.desired_date)}</td>
                  <td className="num">{toHHMM(w.from_min)}–{toHHMM(w.to_min)}</td>
                  <td>{w.barber_name ?? <span className="muted">Cualquiera</span>}</td>
                  <td><span className={`badge badge--${LABELS[w.status][1]}`}>{LABELS[w.status][0]}</span></td>
                  <td className="right">
                    {['waiting', 'notified'].includes(w.status) && (
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <button className="btn btn--sm" onClick={() => notify(w.id)}>Buscar turno y avisar</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => discard(w.id)}>Descartar</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
