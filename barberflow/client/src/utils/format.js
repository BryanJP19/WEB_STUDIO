let currency = 'DOP';
export const setCurrency = (c) => { currency = c; };

/** Montos enteros sin decimales (RD$500); con centavos, siempre dos (RD$94.50). */
export const money = (n) => {
  const v = Number(n) || 0;
  const digits = Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2;
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
};

export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Fecha local 'YYYY-MM-DD' (sin desfases por zona horaria). */
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const startOfWeek = (s) => { const d = parseYmd(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return ymd(d); };

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const fmtDate = (s, opts = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  cap(new Intl.DateTimeFormat('es', opts).format(parseYmd(s)));
export const fmtShort = (s) => cap(new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' }).format(parseYmd(s)));
export const fmtDuration = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);

export const STATUS = {
  pending: { label: 'Pendiente', tone: 'warning' },
  confirmed: { label: 'Confirmada', tone: 'info' },
  paid: { label: 'Pagada', tone: 'teal' },
  in_chair: { label: 'En silla', tone: 'accent' },
  completed: { label: 'Completada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'muted' },
  no_show: { label: 'No-show', tone: 'danger' },
};

export const PAYMENT_METHOD = { card_online: 'Tarjeta en línea', cash: 'Efectivo', transfer: 'Transferencia', card_pos: 'Tarjeta en local' };
export const PAYMENT_KIND = { deposit: 'Depósito', full: 'Pago total', balance: 'Saldo', tip: 'Propina' };
export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
