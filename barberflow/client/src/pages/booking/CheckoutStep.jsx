import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { money } from '../../utils/format.js';
import { ErrorAlert, Field } from '../../components/ui.jsx';

/** Paso final: datos del cliente, propina, cupón, recompensa, forma de pago y políticas. */
export default function CheckoutStep({ config, draft, onBooked }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '' });
  const [tip, setTip] = useState(null); // { type, value } | null
  const [customTip, setCustomTip] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(null);
  const [useReward, setUseReward] = useState(false);
  const options = [
    !config.deposit_required && config.allow_pay_in_store && ['in_store', 'Pagar en el local', 'Efectivo, tarjeta o transferencia el día de la cita'],
    ['deposit', `Depósito ${config.deposit_type === 'percent' ? `del ${config.deposit_value}%` : `de ${money(config.deposit_value)}`}`, 'Asegura tu turno; el resto lo pagas en el local'],
    ['full', 'Pagar todo ahora', 'Tarjeta en línea, sin filas al salir'],
  ].filter(Boolean);
  const [paymentOption, setPaymentOption] = useState(options[0][0]);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState(null);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const phoneDigits = form.phone.replace(/\D/g, '');

  // Presupuesto calculado por el servidor (misma lógica que la reserva real).
  useEffect(() => {
    const t = setTimeout(() => {
      api.post('/public/quote', {
        service_ids: draft.serviceIds,
        barber_id: draft.barberId,
        tip,
        promo_code: promo,
        use_reward: useReward,
        phone: phoneDigits.length >= 7 ? form.phone : null,
        payment_option: paymentOption,
      })
        .then((q) => { setQuote(q); setQuoteError(null); })
        .catch((e) => {
          setQuoteError(e);
          if (promo) setPromo(null);
        });
    }, 250);
    return () => clearTimeout(t);
  }, [draft.serviceIds, draft.barberId, tip, promo, useReward, paymentOption, form.phone, phoneDigits.length]);

  useEffect(() => {
    if (quote && quote.rewards_available === 0 && useReward) setUseReward(false);
  }, [quote, useReward]);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post('/bookings', {
        branch_id: draft.branchId,
        barber_id: draft.barberId,
        service_ids: draft.serviceIds,
        date: draft.date,
        start_min: draft.slot.start_min,
        client: { name: form.name, phone: form.phone, email: form.email || null },
        tip,
        promo_code: promo,
        use_reward: useReward,
        payment_option: paymentOption,
        notes: form.notes || null,
        waitlist_id: draft.waitlistId,
      });
      onBooked(res);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  };

  const tipChoices = [0, ...config.tip_options];
  const dueNow = quote?.due_now ?? 0;

  return (
    <form className="stack checkout" onSubmit={submit}>
      <h2 className="booking__title">Tus datos y pago</h2>

      <div className="grid-2">
        <Field label="Nombre completo" htmlFor="name">
          <input id="name" className="input" required minLength={2} autoComplete="name" value={form.name} onChange={set('name')} />
        </Field>
        <Field label="WhatsApp" htmlFor="phone" hint="Con código de país. Ahí te llega la confirmación.">
          <input id="phone" className="input" required inputMode="tel" autoComplete="tel" placeholder="+1 809 555 1234" value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Correo (opcional)" htmlFor="email">
          <input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Nota para el barbero (opcional)" htmlFor="notes">
          <input id="notes" className="input" maxLength={500} placeholder="Ej.: quiero probar un mid fade" value={form.notes} onChange={set('notes')} />
        </Field>
      </div>

      <fieldset className="checkout__group">
        <legend>Propina para tu barbero</legend>
        <div className="chips">
          {tipChoices.map((p) => {
            const active = p === 0 ? !tip : tip?.type === 'percent' && tip.value === p;
            return (
              <button key={p} type="button" className={`chip ${active ? 'is-active' : ''}`} aria-pressed={active}
                onClick={() => { setCustomTip(''); setTip(p === 0 ? null : { type: 'percent', value: p }); }}>
                {p === 0 ? 'Sin propina' : `${p}%`}
              </button>
            );
          })}
          <input
            className="input chip-input num"
            type="number"
            min="0"
            step="10"
            placeholder="Monto libre"
            aria-label="Propina con monto libre"
            value={customTip}
            onChange={(e) => {
              setCustomTip(e.target.value);
              const v = Number(e.target.value);
              setTip(v > 0 ? { type: 'amount', value: v } : null);
            }}
          />
        </div>
      </fieldset>

      <fieldset className="checkout__group">
        <legend>Código promocional</legend>
        {promo ? (
          <div className="row">
            <span className="tag">{promo}</span>
            <span className="small muted">{quote?.promo?.description}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setPromo(null); setPromoInput(''); }}>Quitar</button>
          </div>
        ) : (
          <div className="row">
            <input className="input promo-input" placeholder="BIENVENIDO10" value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} />
            <button type="button" className="btn" disabled={!promoInput} onClick={() => setPromo(promoInput.trim())}>Aplicar</button>
          </div>
        )}
        {quote?.rewards_available > 0 && (
          <label className="check reward">
            <input type="checkbox" checked={useReward} onChange={(e) => setUseReward(e.target.checked)} />
            Usar mi recompensa de fidelidad ({config.loyalty_reward_percent}% de descuento) 🎉
          </label>
        )}
        {quote && quote.visits_count > 0 && config.loyalty_target_visits > 0 && (
          <p className="small muted">
            Llevas {quote.visits_count} visitas. Cada {config.loyalty_target_visits} visitas ganas un {config.loyalty_reward_percent}% de descuento.
          </p>
        )}
      </fieldset>

      <fieldset className="checkout__group">
        <legend>¿Cómo quieres pagar?</legend>
        <div className="pay-options">
          {options.map(([value, label, hint]) => (
            <label key={value} className={`pay-option ${paymentOption === value ? 'is-active' : ''}`}>
              <input type="radio" name="pay" value={value} checked={paymentOption === value} onChange={() => setPaymentOption(value)} />
              <span><strong>{label}</strong><span className="muted small">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <ErrorAlert error={quoteError} />
      {quote && (
        <div className="totals">
          <div><span>Subtotal</span><span className="num">{money(quote.subtotal)}</span></div>
          {quote.discount > 0 && <div className="totals__discount"><span>Descuento</span><span className="num">−{money(quote.discount)}</span></div>}
          {quote.tip > 0 && <div><span>Propina</span><span className="num">{money(quote.tip)}</span></div>}
          <div className="totals__total"><span>Total</span><span className="num">{money(quote.total)}</span></div>
          {paymentOption !== 'in_store' && (
            <div className="totals__due"><span>Pagas ahora</span><strong className="num">{money(dueNow)}</strong></div>
          )}
        </div>
      )}

      <div className="policy">
        <h3>Políticas</h3>
        <ul>
          <li>Cancela o reprograma <strong>sin cargo hasta {config.cancel_window_hours} h antes</strong> desde el enlace de tu cita.</li>
          <li>Si cancelas después o no te presentas, el depósito no es reembolsable.</li>
          {paymentOption !== 'in_store' && <li>Tu turno queda apartado {config.hold_minutes} minutos mientras completas el pago.</li>}
        </ul>
        <label className="check">
          <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          Acepto las políticas de cancelación
        </label>
      </div>

      <ErrorAlert error={error} />
      <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting || !quote || !accepted}>
        {submitting ? 'Reservando…' : paymentOption === 'in_store' ? 'Confirmar reserva' : `Ir a pagar ${money(dueNow)}`}
      </button>
      {config.payment_provider === 'mock' && paymentOption !== 'in_store' && (
        <p className="small muted center">Modo de prueba: el pago se simula, no se cobra nada.</p>
      )}
    </form>
  );
}
