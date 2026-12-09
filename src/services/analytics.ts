import { track } from '@vercel/analytics'

/**
 * Eventos de Vercel Analytics. Las visitas se ven en el plan gratuito;
 * los eventos personalizados requieren el plan Pro. Nunca debe romper el sitio.
 */
export const trackEvent = (name: string, data?: Record<string, string | number | boolean>) => {
  try { track(name, data) } catch { /* sin analítica */ }
}

/** Clic en WhatsApp con el lugar de origen (atributo data-origen del enlace) */
export const trackWhatsApp = (origen: string) => trackEvent('WhatsApp', { origen })
