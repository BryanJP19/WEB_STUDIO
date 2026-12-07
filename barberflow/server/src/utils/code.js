import { randomInt } from 'node:crypto';

// Sin 0/O/1/I para que el código se pueda dictar por teléfono.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function appointmentCode() {
  let s = '';
  for (let i = 0; i < 8; i += 1) s += ALPHABET[randomInt(ALPHABET.length)];
  return `BF-${s}`;
}
