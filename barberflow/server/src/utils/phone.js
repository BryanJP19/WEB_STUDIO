/** Normaliza teléfonos a "+<dígitos>" o "<dígitos>" para compararlos y usarlos en WhatsApp. */
export const normalizePhone = (phone) => {
  const s = String(phone).trim();
  return (s.startsWith('+') ? '+' : '') + s.replace(/\D/g, '');
};
