import { env } from '@/config/env'

declare global { interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } }

/**
 * Google Analytics 4: solo se carga si existe VITE_GA_MEASUREMENT_ID y nunca en el panel privado.
 * Si lo activas, informa en la política de privacidad que GA usa cookies.
 */
export function loadGoogleAnalytics() {
  const id = env.gaMeasurementId
  if (!id || typeof window === 'undefined' || window.gtag || location.pathname.startsWith('/admin')) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag(...args: unknown[]) { window.dataLayer!.push(args) }
  window.gtag('js', new Date())
  window.gtag('config', id, { anonymize_ip: true })
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.append(s)
}
