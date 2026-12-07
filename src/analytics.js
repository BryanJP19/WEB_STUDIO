import { track } from '@vercel/analytics'

// Evento "WhatsApp" en Vercel Analytics, con el lugar de la página desde donde se hizo clic.
// Las visitas se ven en el plan gratuito; los eventos personalizados requieren el plan Pro.
export const trackWhatsApp = (origen) => {
  try { track('WhatsApp', { origen }) } catch { /* la analítica nunca debe romper el sitio */ }
}
