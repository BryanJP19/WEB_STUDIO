import * as booking from '../services/bookingService.js';
import { joinWaitlist } from '../services/waitlistService.js';

export async function create(req, res) {
  res.status(201).json(await booking.createBooking(req.body));
}
export const show = async (req, res) => res.json(await booking.getPublicBooking(req.validParams.code));
export const cancel = async (req, res) =>
  res.json(await booking.cancelByClient({ code: req.validParams.code, phone: req.body.phone }));
export const reschedule = async (req, res) =>
  res.json(await booking.reschedule({ code: req.validParams.code, ...req.body }));
export const checkout = async (req, res) => res.json(await booking.retryCheckout(req.validParams.code));

export async function waitlist(req, res) {
  const entry = await joinWaitlist(req.body);
  res.status(201).json({ id: entry.id, status: entry.status, desired_date: entry.desired_date });
}
