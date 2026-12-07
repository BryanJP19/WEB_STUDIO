export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function commissionFor(price, type, value) {
  if (type === 'fixed') return round2(Math.min(Number(value), Number(price)));
  return round2((Number(price) * Number(value)) / 100);
}
