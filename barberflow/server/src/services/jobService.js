import { expireHolds } from './bookingService.js';
import { sendDueReminders } from './reminderService.js';
import { scanWaitlist } from './waitlistService.js';

let running = false;

/** Ejecuta todas las tareas programadas. Evita solaparse consigo mismo. */
export async function runJobs() {
  if (running) return { skipped: true };
  running = true;
  try {
    const expired = await expireHolds();
    const reminders = await sendDueReminders();
    const waitlist = await scanWaitlist();
    return { expired_holds: expired, reminders_sent: reminders, waitlist_notified: waitlist };
  } finally {
    running = false;
  }
}

/** Planificador en proceso (para un solo servidor). En serverless usa un cron externo → POST /api/jobs/run. */
export function startScheduler(intervalSec) {
  const tick = () => runJobs().catch((err) => console.error('[jobs]', err));
  const timer = setInterval(tick, intervalSec * 1000);
  timer.unref();
  setTimeout(tick, 5000).unref();
  return timer;
}
