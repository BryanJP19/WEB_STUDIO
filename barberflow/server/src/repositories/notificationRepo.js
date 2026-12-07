import { db } from '../db/index.js';

export const logNotification = (row) => db.insert('notifications', row);
export const listNotifications = ({ appointmentId } = {}) =>
  appointmentId
    ? db.query('SELECT * FROM notifications WHERE appointment_id = :appointmentId ORDER BY created_at DESC', { appointmentId })
    : db.query('SELECT * FROM notifications ORDER BY created_at DESC OFFSET 0 ROWS FETCH NEXT 100 ROWS ONLY');
