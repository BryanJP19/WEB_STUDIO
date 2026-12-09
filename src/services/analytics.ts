import { track } from '@vercel/analytics'

/**
 * Eventos de analítica. Vercel Analytics (los eventos personalizados requieren el plan Pro)
 * y, si está configurado, Google Analytics 4. Nunca debe romper el sitio.
 */
export const trackEvent = (name: string, data?: Record<string, string | number | boolean>) => {
  try { track(name, data) } catch { /* sin analítica */ }
  try { window.gtag?.('event', name.toLowerCase(), data ?? {}) } catch { /* GA no cargado */ }
}

/** Clic en WhatsApp con el lugar de origen (atributo data-origen del enlace) */
export const trackWhatsApp = (origen: string) => trackEvent('WhatsApp', { origen })
