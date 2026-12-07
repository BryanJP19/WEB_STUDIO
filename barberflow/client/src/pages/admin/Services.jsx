import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDuration, money } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, PageHeader } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import './Admin.css';

const EMPTY = { name: '', category: 'Corte', description: '', duration_min: 30, price: 500, commission_type: '', commission_value: '', active: true, sort_order: 0 };

export default function Services() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api.get('/admin/services').then(setList).catch(setError);
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    const { id, ...s } = editing;
    const body = {
      name: s.name, category: s.category, description: s.description || null, duration_min: Number(s.duration_min), price: Number(s.price),
      commission_type: s.commission_type || null, commission_value: s.commission_type ? Number(s.commission_value) : null,
      active: s.active, sort_order: Number(s.sort_order) || 0,
    };
    try {
      if (id) await api.put(`/admin/services/${id}`, body); else await api.post('/admin/services', body);
      toast('Servicio guardado');
      setEditing(null);
      load();
    } catch (err) { setError(err); }
  };
  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const categories = [...new Set((list ?? []).map((s) => s.category))];

  return (
    <>
      <PageHeader eyebrow="Catálogo" title="Servicios" actions={<button className="btn btn--primary" onClick={() => { setError(null); setEditing(EMPTY); }}>+ Nuevo servicio</button>}>
        Si un servicio no tiene comisión propia, se usa la del barbero.
      </PageHeader>
      {!list ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Servicio</th><th>Categoría</th><th className="right">Duración</th><th className="right">Precio</th><th className="right">Comisión</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'inactive'}>
                  <td><strong>{s.name}</strong><div className="small muted">{s.description}</div></td>
                  <td>{s.category}</td>
                  <td className="right num">{fmtDuration(s.duration_min)}</td>
                  <td className="right num">{money(s.price)}</td>
                  <td className="right num small">{s.commission_type ? (s.commission_type === 'percent' ? `${s.commission_value}%` : money(s.commission_value)) : <span className="muted">del barbero</span>}</td>
                  <td>{s.active ? <span className="badge badge--success">Activo</span> : <span className="badge badge--muted">Inactivo</span>}</td>
                  <td className="right"><button className="btn btn--sm" onClick={() => { setError(null); setEditing({ ...EMPTY, ...s, commission_type: s.commission_type ?? '', commission_value: s.commission_value ?? '', description: s.description ?? '' }); }}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(editing)} title={editing?.id ? 'Editar servicio' : 'Nuevo servicio'} onClose={() => setEditing(null)}
        footer={<><button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn--primary" form="svc-form">Guardar</button></>}>
        {editing && (
          <form id="svc-form" className="stack" onSubmit={save}>
            <Field label="Nombre"><input className="input" required minLength={2} value={editing.name} onChange={set('name')} /></Field>
            <div className="grid-2">
              <Field label="Categoría">
                <input className="input" required list="cats" value={editing.category} onChange={set('category')} />
                <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Orden"><input className="input num" type="number" value={editing.sort_order} onChange={set('sort_order')} /></Field>
              <Field label="Duración (min)"><input className="input num" type="number" min="5" step="5" required value={editing.duration_min} onChange={set('duration_min')} /></Field>
              <Field label="Precio"><input className="input num" type="number" min="0" step="0.01" required value={editing.price} onChange={set('price')} /></Field>
              <Field label="Comisión propia">
                <select className="select" value={editing.commission_type} onChange={set('commission_type')}>
                  <option value="">Usar la del barbero</option><option value="percent">Porcentaje</option><option value="fixed">Monto fijo</option>
                </select>
              </Field>
              {editing.commission_type && (
                <Field label="Valor"><input className="input num" type="number" min="0" step="0.5" required value={editing.commission_value} onChange={set('commission_value')} /></Field>
              )}
            </div>
            <Field label="Descripción"><input className="input" maxLength={300} value={editing.description} onChange={set('description')} /></Field>
            <label className="check"><input type="checkbox" checked={editing.active} onChange={set('active')} /> Activo (se puede reservar)</label>
            <ErrorAlert error={error} />
          </form>
        )}
      </Modal>
    </>
  );
}
