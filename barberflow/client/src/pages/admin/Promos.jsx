import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { money } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, PageHeader } from '../../components/ui.jsx';
import Modal from '../../components/Modal.jsx';
import './Admin.css';

const EMPTY = { code: '', description: '', discount_type: 'percent', discount_value: 10, max_uses: '', valid_from: '', valid_to: '', active: true };

export default function Promos() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api.get('/admin/promos').then(setList).catch(setError);
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    const { id, ...p } = editing;
    const body = {
      code: p.code, description: p.description || null, discount_type: p.discount_type, discount_value: Number(p.discount_value),
      max_uses: p.max_uses ? Number(p.max_uses) : null, valid_from: p.valid_from || null, valid_to: p.valid_to || null, active: p.active,
    };
    try {
      if (id) await api.put(`/admin/promos/${id}`, body); else await api.post('/admin/promos', body);
      toast('Código guardado');
      setEditing(null);
      load();
    } catch (err) { setError(err); }
  };
  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <>
      <PageHeader eyebrow="Marketing" title="Códigos promocionales" actions={<button className="btn btn--primary" onClick={() => { setError(null); setEditing(EMPTY); }}>+ Nuevo código</button>}>
        Descuentos por porcentaje o monto fijo, con vigencia y límite de usos.
      </PageHeader>
      {!list ? <Loading /> : list.length === 0 ? <div className="empty">Aún no hay códigos.</div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Código</th><th>Descuento</th><th>Vigencia</th><th className="right">Usos</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={p.active ? '' : 'inactive'}>
                  <td><span className="tag num">{p.code}</span><div className="small muted">{p.description}</div></td>
                  <td className="num">{p.discount_type === 'percent' ? `${p.discount_value}%` : money(p.discount_value)}</td>
                  <td className="small num">{p.valid_from || '—'} → {p.valid_to || '∞'}</td>
                  <td className="right num">{p.used_count}{p.max_uses ? ` / ${p.max_uses}` : ''}</td>
                  <td>{p.active ? <span className="badge badge--success">Activo</span> : <span className="badge badge--muted">Pausado</span>}</td>
                  <td className="right"><button className="btn btn--sm" onClick={() => { setError(null); setEditing({ ...EMPTY, ...p, description: p.description ?? '', max_uses: p.max_uses ?? '', valid_from: p.valid_from ?? '', valid_to: p.valid_to ?? '' }); }}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(editing)} title={editing?.id ? 'Editar código' : 'Nuevo código'} onClose={() => setEditing(null)}
        footer={<><button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancelar</button><button className="btn btn--primary" form="promo-form">Guardar</button></>}>
        {editing && (
          <form id="promo-form" className="stack" onSubmit={save}>
            <div className="grid-2">
              <Field label="Código"><input className="input num" required pattern="[A-Za-z0-9_\-]{3,40}" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} /></Field>
              <Field label="Descripción"><input className="input" value={editing.description} onChange={set('description')} /></Field>
              <Field label="Tipo">
                <select className="select" value={editing.discount_type} onChange={set('discount_type')}>
                  <option value="percent">Porcentaje</option><option value="fixed">Monto fijo</option>
                </select>
              </Field>
              <Field label="Valor"><input className="input num" type="number" min="1" step="0.01" required value={editing.discount_value} onChange={set('discount_value')} /></Field>
              <Field label="Válido desde"><input className="input" type="date" value={editing.valid_from} onChange={set('valid_from')} /></Field>
              <Field label="Válido hasta"><input className="input" type="date" value={editing.valid_to} onChange={set('valid_to')} /></Field>
              <Field label="Máximo de usos" hint="Vacío = ilimitado"><input className="input num" type="number" min="1" value={editing.max_uses} onChange={set('max_uses')} /></Field>
            </div>
            <label className="check"><input type="checkbox" checked={editing.active} onChange={set('active')} /> Activo</label>
            <ErrorAlert error={error} />
          </form>
        )}
      </Modal>
    </>
  );
}
