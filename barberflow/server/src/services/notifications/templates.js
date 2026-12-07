import { env } from '../../config/env.js';
import { toHHMM } from '../../utils/time.js';

const money = (n) => new Intl.NumberFormat('es-DO', { style: 'currency', currency: env.CURRENCY }).format(Number(n));
const when = (a) => {
  const d = new Date(`${a.appt_date}T12:00:00Z`);
  const day = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);
  return `${day} a las ${toHHMM(a.start_min)}`;
};
const link = (a) => `${env.APP_URL}/cita/${a.code}`;

/** Plantillas de mensajes. ctx = { appointment, client, barber, business, extra }. */
export const templates = {
  booking_confirmed: ({ appointment: a, client, barber, business }) => ({
    subject: `Cita confirmada · ${a.code}`,
    body: `Hola ${client.name}, tu cita en ${business} está confirmada ✂️\n` +
      `📅 ${when(a)} con ${barber.display_name}\n💵 Total: ${money(a.total)} (pagado: ${money(a.amount_paid)})\n` +
      `Código: ${a.code}\nGestiona tu cita: ${link(a)}`,
  }),
  booking_cancelled: ({ appointment: a, client, extra }) => ({
    subject: `Cita cancelada · ${a.code}`,
    body: `Hola ${client.name}, tu cita ${a.code} del ${when(a)} fue cancelada.` +
      (extra?.refunded ? ` Te reembolsamos ${money(extra.refunded)}.` : '') +
      (extra?.retained ? ` El depósito de ${money(extra.retained)} no es reembolsable por cancelar fuera de plazo.` : ''),
  }),
  booking_rescheduled: ({ appointment: a, client, barber }) => ({
    subject: `Cita reprogramada · ${a.code}`,
    body: `Hola ${client.name}, tu cita quedó para el ${when(a)} con ${barber.display_name}.\nDetalles: ${link(a)}`,
  }),
  reminder_24h: ({ appointment: a, client, barber }) => ({
    subject: 'Recordatorio: tu cita es mañana',
    body: `Hola ${client.name}, te recordamos tu cita mañana: ${when(a)} con ${barber.display_name}.\n` +
      `Si no puedes asistir, reprograma aquí: ${link(a)}`,
  }),
  reminder_2h: ({ appointment: a, client, barber }) => ({
    subject: 'Tu cita es en 2 horas',
    body: `¡${client.name}, te esperamos en 2 horas! ${toHHMM(a.start_min)} con ${barber.display_name}. Código ${a.code}.`,
  }),
  payment_received: ({ appointment: a, client, extra }) => ({
    subject: `Pago recibido · ${a.code}`,
    body: `Hola ${client.name}, recibimos tu pago de ${money(extra.amount)} para la cita ${a.code}. ¡Gracias!`,
  }),
  waitlist_slot: ({ client, extra }) => ({
    subject: '¡Se liberó un turno!',
    body: `Hola ${client.name}, se liberó un turno el ${extra.date} a las ${extra.time}` +
      `${extra.barber ? ` con ${extra.barber}` : ''}. Resérvalo antes de que lo tome otra persona: ${extra.url}`,
  }),
};
