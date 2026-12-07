import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { money, fmtDate, fmtDuration, toHHMM, ymd } from '../../utils/format.js';
import { ErrorAlert, Field, Loading } from '../../components/ui.jsx';
import SlotPicker from '../../components/SlotPicker.jsx';
import WaitlistForm from './WaitlistForm.jsx';
import CheckoutStep from './CheckoutStep.jsx';
import './Booking.css';

const STEPS = ['Sucursal', 'Barbero', 'Servicios', 'Fecha y hora', 'Confirmar'];

export default function BookingPage() {
  const { config } = useConfig();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [catalog, setCatalog] = useState(null);
  const [step, setStep] = useState(0);
  const [branchId, setBranchId] = useState(null);
  const [barberId, setBarberId] = useState('any');
  const [serviceIds, setServiceIds] = useState([]);
  const [date, setDate] = useState(ymd());
  const [slot, setSlot] = useState(null);
  const [noSlots, setNoSlots] = useState(false);
  const [waitlistId, setWaitlistId] = useState(null);
  const [error, setError] = useState(null);

  // Catálogo + prellenado desde enlaces (p. ej. aviso de lista de espera).
  useEffect(() => {
    Promise.all([api.get('/public/branches'), api.get('/public/barbers'), api.get('/public/services')])
      .then(([branches, barbers, services]) => {
        setCatalog({ branches, barbers, services });
        const pBranch = Number(params.get('branch')) || (branches.length === 1 ? branches[0].id : null);
        if (pBranch) setBranchId(pBranch);
        const pBarber = params.get('barber');
        if (pBarber) setBarberId(pBarber === 'any' ? 'any' : Number(pBarber));
        const pServices = (params.get('services') || '').split(',').map(Number).filter(Boolean);
        if (pServices.length) setServiceIds(pServices);
        if (params.get('date')) setDate(params.get('date'));
        if (params.get('waitlist')) setWaitlistId(Number(params.get('waitlist')));
        const pTime = params.get('time');
        if (pBranch && pBarber && pServices.length && params.get('date') && pTime) {
          setSlot({ start_min: Number(pTime), time: toHHMM(Number(pTime)) });
          setStep(3); // que el cliente confirme el horario y siga
        } else {
          setStep(pBranch ? 1 : 0);
        }
      })
      .catch(setError);
  }, [params]);

  const branch = catalog?.branches.find((b) => b.id === branchId);
  const barbers = useMemo(() => catalog?.barbers.filter((b) => b.branch_id === branchId) ?? [], [catalog, branchId]);
  const barber = barberId === 'any' ? null : barbers.find((b) => b.id === barberId);
  const selected = useMemo(() => catalog?.services.filter((s) => serviceIds.includes(s.id)) ?? [], [catalog, serviceIds]);
  const subtotal = selected.reduce((s, x) => s + Number(x.price), 0);
  const duration = selected.reduce((s, x) => s + x.duration_min, 0);
  const handleEmpty = useCallback((empty) => setNoSlots(empty), []);

  if (error) return <div className="container booking"><ErrorAlert error={error} /></div>;
  if (!catalog || !config) return <Loading />;

  const canNext = [Boolean(branchId), Boolean(barberId), serviceIds.length > 0, Boolean(slot)][step] ?? false;
  const go = (n) => { setStep(n); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggleService = (id) => {
    setSlot(null);
    setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };

  const categories = [...new Set(catalog.services.map((s) => s.category))];
  const bookingDraft = { branchId, barberId: barberId === 'any' ? null : barberId, serviceIds, date, slot, waitlistId };

  return (
    <div className="container booking">
      <header className="booking__head">
        <p className="eyebrow">Reserva en línea</p>
        <h1>Agenda tu corte</h1>
        <ol className="steps" aria-label="Progreso">
          {STEPS.map((label, i) => (
            <li key={label} className={`steps__item ${i === step ? 'is-current' : ''} ${i < step ? 'is-done' : ''}`}>
              <button type="button" disabled={i > step} onClick={() => go(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="steps__num num">{String(i + 1).padStart(2, '0')}</span>
                <span className="steps__label">{label}</span>
              </button>
            </li>
          ))}
        </ol>
      </header>

      <div className="booking__layout">
        <section className="booking__panel">
          {step === 0 && (
            <div className="stack">
              <h2 className="booking__title">¿En qué sucursal?</h2>
              <div className="choice-grid">
                {catalog.branches.map((b) => (
                  <button key={b.id} type="button" className={`choice ${branchId === b.id ? 'is-active' : ''}`}
                    onClick={() => { setBranchId(b.id); setBarberId('any'); setSlot(null); go(1); }}>
                    <strong>{b.name}</strong>
                    <span className="muted small">{b.address}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="stack">
              <h2 className="booking__title">Elige a tu barbero</h2>
              <div className="choice-grid">
                <button type="button" className={`choice choice--any ${barberId === 'any' ? 'is-active' : ''}`}
                  onClick={() => { setBarberId('any'); setSlot(null); go(2); }}>
                  <span className="avatar avatar--any" aria-hidden="true">✦</span>
                  <strong>Cualquier barbero disponible</strong>
                  <span className="muted small">Más horarios para elegir</span>
                </button>
                {barbers.map((b) => (
                  <button key={b.id} type="button" className={`choice ${barberId === b.id ? 'is-active' : ''}`}
                    onClick={() => { setBarberId(b.id); setSlot(null); go(2); }}>
                    <span className="avatar" style={{ '--c': b.color }} aria-hidden="true">
                      {b.display_name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                    </span>
                    <strong>{b.display_name}</strong>
                    <span className="muted small">{b.specialty}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="stack">
              <h2 className="booking__title">¿Qué te hacemos hoy?</h2>
              <p className="muted small">Puedes elegir varios servicios; sumamos la duración automáticamente.</p>
              {categories.map((cat) => (
                <div key={cat} className="stack">
                  <h3 className="booking__cat">{cat}</h3>
                  <div className="service-list">
                    {catalog.services.filter((s) => s.category === cat).map((s) => {
                      const on = serviceIds.includes(s.id);
                      return (
                        <label key={s.id} className={`service ${on ? 'is-active' : ''}`}>
                          <input type="checkbox" checked={on} onChange={() => toggleService(s.id)} />
                          <span className="service__check" aria-hidden="true" />
                          <span className="service__info">
                            <strong>{s.name}</strong>
                            {s.description && <span className="muted small">{s.description}</span>}
                          </span>
                          <span className="service__meta">
                            <strong className="num">{money(s.price)}</strong>
                            <span className="muted small num">{fmtDuration(s.duration_min)}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <h2 className="booking__title">Elige fecha y hora</h2>
              <p className="muted small">
                Duración total: <strong className="num">{fmtDuration(duration)}</strong>
                {barber ? ` · con ${barber.display_name}` : ' · con cualquier barbero'}
              </p>
              <SlotPicker
                branchId={branchId}
                barberId={barberId}
                serviceIds={serviceIds}
                date={date}
                onDateChange={(d) => { setDate(d); setSlot(null); }}
                value={slot?.start_min}
                onChange={setSlot}
                onEmpty={handleEmpty}
              />
              {noSlots && (
                <WaitlistForm branchId={branchId} barberId={barberId === 'any' ? null : barberId} serviceIds={serviceIds} date={date} />
              )}
            </div>
          )}

          {step === 4 && (
            <CheckoutStep
              config={config}
              draft={bookingDraft}
              onBooked={({ booking, checkout_url: url }) => {
                if (url) window.location.assign(url);
                else navigate(`/cita/${booking.code}?nueva=1`);
              }}
            />
          )}

          {step < 4 && (
            <div className="booking__nav">
              {step > 0 && <button type="button" className="btn btn--ghost" onClick={() => go(step - 1)}>← Atrás</button>}
              <button type="button" className="btn btn--primary btn--lg" disabled={!canNext} onClick={() => go(step + 1)}>
                Continuar →
              </button>
            </div>
          )}
        </section>

        <aside className="summary" aria-label="Resumen de la reserva">
          <h2 className="summary__title">Tu reserva</h2>
          <dl className="summary__list">
            <div><dt>Sucursal</dt><dd>{branch?.name ?? '—'}</dd></div>
            <div><dt>Barbero</dt><dd>{barber?.display_name ?? (step > 1 ? 'Cualquiera disponible' : '—')}</dd></div>
            <div>
              <dt>Servicios</dt>
              <dd>
                {selected.length === 0 ? '—' : (
                  <ul className="summary__services">
                    {selected.map((s) => <li key={s.id}><span>{s.name}</span><span className="num">{money(s.price)}</span></li>)}
                  </ul>
                )}
              </dd>
            </div>
            <div><dt>Cuándo</dt><dd className="summary__when">{slot ? `${fmtDate(date)} · ${slot.time}` : '—'}</dd></div>
            <div><dt>Duración</dt><dd className="num">{duration ? fmtDuration(duration) : '—'}</dd></div>
          </dl>
          <div className="summary__total">
            <span>Subtotal</span>
            <strong className="num">{money(subtotal)}</strong>
          </div>
          <Field>
            <p className="small muted">
              Cancela o reprograma sin cargo hasta {config.cancel_window_hours} h antes.
              {config.deposit_required && ` Se requiere un depósito para confirmar.`}
            </p>
          </Field>
        </aside>
      </div>
    </div>
  );
}
