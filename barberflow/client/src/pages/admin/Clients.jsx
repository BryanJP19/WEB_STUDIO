import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtShort, money } from '../../utils/format.js';
import { ErrorAlert, Field, Loading, PageHeader, StatusBadge } from '../../components/ui.jsx';
import './Admin.css';

const PRESET_TAGS = ['VIP', 'Frecuente', 'Nuevo', 'Moroso'];

export default function Clients() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => api.get('/admin/clients', { q, tag }).then(setList).catch(setError), 250);
    return () => clearTimeout(t);
  }, [q, tag]);

  const open = async (id) => {
    const c = await api.get(`/admin/clients/${id}`);
    setSelected(c);
    setForm({ name: c.name, email: c.email ?? '', tags: c.tags, hair_type: c.hair_type ?? '', style_notes: c.style_notes ?? '', preferences: c.preferences ?? '' });
  };

  const tags = form ? form.tags.split(',').filter(Boolean) : [];
  const toggleTag = (t) => setForm({ ...form, tags: (tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]).join(',') });

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/admin/clients/${selected.id}`, { ...form, email: form.email || null });
      toast('Cliente actualizado');
      open(selected.id);
      setList((l) => l.map((c) => (c.id === selected.id ? { ...c, ...form } : c)));
    } catch (err) { setError(err); }
  };

  return (
    <>
      <PageHeader eyebrow="CRM" title="Clientes">Historial, etiquetas y ficha de estilo visible para los barberos.</PageHeader>
      <div className="toolbar">
        <input className="input" placeholder="Buscar por nombre, teléfono o correo" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <select className="select" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Etiqueta">
          <option value="">Todas las etiquetas</option>
          {PRESET_TAGS.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <ErrorAlert error={error} />
      <div className="client-layout">
        <div className="table-wrap client-list">
          {!list ? <Loading /> : (
            <table className="table">
              <thead><tr><th>Cliente</th><th className="right">Visitas</th><th className="right">Gastado</th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className={selected?.id === c.id ? 'is-active' : ''} onClick={() => open(c.id)} style={{ cursor: 'pointer' }}>
                    <td>
                      <strong>{c.name}</strong> {c.tags && c.tags.split(',').map((t) => <span key={t} className="tag">{t}</span>)}
                      <div className="small muted num">{c.phone}{c.last_visit ? ` · última: ${fmtShort(c.last_visit)}` : ''}</div>
                    </td>
                    <td className="right num">{c.visits_count}</td>
                    <td className="right num">{money(c.lifetime_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!selected ? <div className="empty">Elige un cliente para ver su ficha.</div> : (
          <div className="stack">
            <form className="card stack" onSubmit={save}>
              <div className="row row--between">
                <h2 className="card__title" style={{ margin: 0 }}>{selected.name}</h2>
                <span className="small muted">{selected.visits_count} visitas · {selected.rewards_available} recompensa(s)</span>
              </div>
              <div className="grid-2">
                <Field label="Nombre"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label="Correo"><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              </div>
              <Field label="Etiquetas">
                <div className="chips-row">
                  {[...new Set([...PRESET_TAGS, ...tags])].map((t) => (
                    <button key={t} type="button" className={`chip ${tags.includes(t) ? 'is-active' : ''}`} aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)}>{t}</button>
                  ))}
                </div>
              </Field>
              <Field label="Tipo de cabello"><input className="input" value={form.hair_type} onChange={(e) => setForm({ ...form, hair_type: e.target.value })} /></Field>
              <Field label="Ficha de estilo (notas técnicas)" hint="Visible para el barbero en cada cita: máquina, degradado, largo…">
                <textarea className="textarea" value={form.style_notes} onChange={(e) => setForm({ ...form, style_notes: e.target.value })} />
              </Field>
              <Field label="Preferencias"><input className="input" value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} /></Field>
              <button className="btn btn--primary">Guardar ficha</button>
            </form>

            <section className="stack">
              <h3>Historial</h3>
              {selected.history.length === 0 ? <div className="empty small">Sin citas.</div> : (
                <div className="table-wrap">
                  <table className="table">
                    <tbody>
                      {selected.history.map((h) => (
                        <tr key={h.id}>
                          <td className="num">{fmtShort(h.appt_date)}</td>
                          <td>{h.barber_name}</td>
                          <td><StatusBadge status={h.status} /></td>
                          <td className="right num">{money(h.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
