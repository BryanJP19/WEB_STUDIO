import { nowLocal, monthRange, addDays, toHHMM } from '../utils/time.js';
import * as metricsRepo from '../repositories/metricsRepo.js';
import { listAppointments } from '../repositories/appointmentRepo.js';
import { round2 } from '../utils/money.js';

export async function dashboard(date = nowLocal().date) {
  const month = monthRange(date);
  const [revenueDay, revenueMonth, dayCounts, monthCounts, performance, daily, upcoming] = await Promise.all([
    metricsRepo.revenueBetween(date, date),
    metricsRepo.revenueBetween(month.from, month.to),
    metricsRepo.statusCounts(date, date),
    metricsRepo.statusCounts(month.from, month.to),
    metricsRepo.barberPerformance(month.from, month.to),
    metricsRepo.dailyRevenue(month.from, month.to),
    listAppointments({ from: date, to: addDays(date, 7), statuses: ['pending', 'confirmed', 'paid', 'in_chair'] }),
  ]);

  const now = nowLocal();
  const closed = (monthCounts.completed ?? 0) + (monthCounts.no_show ?? 0);
  return {
    date,
    revenue_day: revenueDay,
    revenue_month: revenueMonth,
    completed_day: dayCounts.completed ?? 0,
    completed_month: monthCounts.completed ?? 0,
    appointments_day: Object.entries(dayCounts).filter(([s]) => s !== 'cancelled').reduce((s, [, n]) => s + n, 0),
    no_show_rate: closed ? round2(((monthCounts.no_show ?? 0) / closed) * 100) : 0,
    cancelled_month: monthCounts.cancelled ?? 0,
    status_counts_month: monthCounts,
    barber_performance: performance,
    daily_revenue: daily,
    upcoming: upcoming
      .filter((a) => a.appt_date > now.date || a.start_min >= now.min - 60)
      .slice(0, 10)
      .map((a) => ({ ...a, time: toHHMM(a.start_min) })),
  };
}

/** Ganancias de un barbero en un rango: comisiones por servicio + propinas. */
export async function barberEarnings(barberId, from, to) {
  const lines = await metricsRepo.commissionLines(barberId, from, to);
  const byAppt = new Map();
  for (const l of lines) {
    if (!byAppt.has(l.appointment_id)) {
      byAppt.set(l.appointment_id, {
        appointment_id: l.appointment_id, code: l.code, appt_date: l.appt_date, time: toHHMM(l.start_min),
        client_name: l.client_name, tip: Number(l.tip), services: [], gross: 0, commission: 0,
      });
    }
    const a = byAppt.get(l.appointment_id);
    a.services.push({ name: l.service_name, price: Number(l.price), commission: Number(l.commission_amount) });
    a.gross = round2(a.gross + Number(l.price));
    a.commission = round2(a.commission + Number(l.commission_amount));
  }
  const history = [...byAppt.values()];
  const byService = {};
  for (const l of lines) {
    byService[l.service_name] ??= { service: l.service_name, count: 0, gross: 0, commission: 0 };
    byService[l.service_name].count += 1;
    byService[l.service_name].gross = round2(byService[l.service_name].gross + Number(l.price));
    byService[l.service_name].commission = round2(byService[l.service_name].commission + Number(l.commission_amount));
  }
  const totals = history.reduce(
    (t, a) => ({
      appointments: t.appointments + 1, gross: round2(t.gross + a.gross),
      commission: round2(t.commission + a.commission), tips: round2(t.tips + a.tip),
    }),
    { appointments: 0, gross: 0, commission: 0, tips: 0 },
  );
  totals.earnings = round2(totals.commission + totals.tips);
  return { from, to, totals, by_service: Object.values(byService), history };
}
