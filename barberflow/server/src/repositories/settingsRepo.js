import { db } from '../db/index.js';

export const SETTING_DEFAULTS = {
  business_name: 'BarberFlow Studio',
  deposit_required: 'false',      // exigir depósito para reservar (anti no-show)
  deposit_type: 'percent',        // percent | fixed
  deposit_value: '30',
  cancel_window_hours: '12',      // cancelar/reprogramar sin cargo hasta X horas antes
  allow_pay_in_store: 'true',
  tip_options: '5,10,15',
  loyalty_target_visits: '10',    // cada N visitas completadas…
  loyalty_reward_percent: '50',   // …una recompensa de X% de descuento
  reminder_24h: 'true',
  reminder_2h: 'true',
};

export async function getSettings(exec = db) {
  const rows = await exec.query('SELECT setting_key, setting_value FROM settings');
  const map = { ...SETTING_DEFAULTS };
  for (const r of rows) map[r.setting_key] = r.setting_value;
  return map;
}

export async function setSetting(key, value, exec = db) {
  const found = await exec.one('SELECT setting_key FROM settings WHERE setting_key = :key', { key });
  if (found) await exec.query('UPDATE settings SET setting_value = :value WHERE setting_key = :key', { key, value: String(value) });
  else await exec.query('INSERT INTO settings (setting_key, setting_value) VALUES (:key, :value)', { key, value: String(value) });
}
