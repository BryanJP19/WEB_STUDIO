import { whatsapp, email } from './channels.js';
import { templates } from './templates.js';
import { logNotification } from '../../repositories/notificationRepo.js';
import { getAppointment } from '../../repositories/appointmentRepo.js';
import { getClient } from '../../repositories/clientRepo.js';
import { getBarber } from '../../repositories/barberRepo.js';
import { getSettings } from '../../repositories/settingsRepo.js';

async function deliver(channel, to, subject, body, meta) {
  let status = 'failed';
  let error = null;
  try {
    ({ status } = channel === 'whatsapp' ? await whatsapp.send(to, body) : await email.send(to, subject, body));
  } catch (err) {
    error = String(err.message).slice(0, 500);
    console.error(`[notify:${channel}]`, error);
  }
  await logNotification({ ...meta, channel, to_address: to, body: body.slice(0, 2000), status, error });
  return status;
}

/**
 * Envía una plantilla por WhatsApp (siempre) y correo (si el cliente tiene email).
 * Nunca lanza: una notificación fallida no debe romper una reserva o un pago.
 */
export async function notify(template, { appointmentId, clientId, extra } = {}) {
  try {
    const appointment = appointmentId ? await getAppointment(appointmentId) : null;
    const client = await getClient(clientId ?? appointment.client_id);
    const barber = appointment ? await getBarber(appointment.barber_id) : null;
    const business = (await getSettings()).business_name;
    const { subject, body } = templates[template]({ appointment, client, barber, business, extra });
    const meta = { appointment_id: appointment?.id ?? null, client_id: client.id, template };

    const results = [await deliver('whatsapp', client.phone, subject, body, meta)];
    if (client.email) results.push(await deliver('email', client.email, subject, body, meta));
    return results;
  } catch (err) {
    console.error(`[notify] ${template}:`, err.message);
    return [];
  }
}
