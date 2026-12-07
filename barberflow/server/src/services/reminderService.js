import { nowLocal, absMin, addDays } from '../utils/time.js';
import { reminderCandidates, updateAppointment } from '../repositories/appointmentRepo.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { notify } from './notifications/notificationService.js';

/**
 * Envía recordatorios de 24 h y 2 h. Idempotente: marca cada recordatorio como enviado.
 * Pensado para dispararse cada pocos minutos (job interno o cron externo → POST /api/jobs/run).
 */
export async function sendDueReminders() {
  const settings = await getSettings();
  const now = nowLocal();
  const nowAbs = absMin(now.date, now.min);
  const candidates = await reminderCandidates(now.date, addDays(now.date, 2));
  let sent = 0;

  for (const a of candidates) {
    const until = absMin(a.appt_date, a.start_min) - nowAbs;
    if (until <= 0) continue;
    if (settings.reminder_2h === 'true' && !a.reminder_2h_sent && until <= 120) {
      // Si faltan menos de 2 h ya no tiene sentido el de 24 h: se marcan ambos.
      await updateAppointment(a.id, { reminder_2h_sent: true, reminder_24h_sent: true });
      await notify('reminder_2h', { appointmentId: a.id });
      sent += 1;
    } else if (settings.reminder_24h === 'true' && !a.reminder_24h_sent && until <= 24 * 60 && until > 120) {
      await updateAppointment(a.id, { reminder_24h_sent: true });
      await notify('reminder_24h', { appointmentId: a.id });
      sent += 1;
    }
  }
  return sent;
}
