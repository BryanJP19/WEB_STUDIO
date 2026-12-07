import { env } from '../config/env.js';

/** 'HH:MM' → minutos desde medianoche. */
export const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};

/** minutos → 'HH:MM'. */
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Fecha y minuto actuales en la zona horaria de la barbería. */
export function nowLocal(date = new Date(), tz = env.BUSINESS_TZ) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, min: Number(parts.hour) * 60 + Number(parts.minute) };
}

const dayNum = (ymd) => Math.round(Date.UTC(...ymd.split('-').map((n, i) => (i === 1 ? n - 1 : +n))) / 86400000);

/** Minutos absolutos (fecha local + minuto) para comparar instantes sin zonas horarias. */
export const absMin = (ymd, min) => dayNum(ymd) * 1440 + min;

/** Suma días a 'YYYY-MM-DD'. */
export function addDays(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Día de la semana (0 = domingo) de 'YYYY-MM-DD'. */
export const weekdayOf = (ymd) => new Date(`${ymd}T00:00:00Z`).getUTCDay();

/** Primer y último día del mes de una fecha. */
export function monthRange(ymd) {
  const [y, m] = ymd.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;
