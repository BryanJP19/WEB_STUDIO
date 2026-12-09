import { useEffect } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { ToastProvider } from '@/components/ui'
import { AppRoutes } from '@/routes/AppRoutes'
import { trackWhatsApp } from '@/services/analytics'
import { loadGoogleAnalytics } from '@/services/integrations/googleAnalytics'

export default function App() {
  // Registra cada clic a WhatsApp con su origen (atributo data-origen del enlace)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="https://wa.me/"]') as HTMLAnchorElement | null
      if (a) trackWhatsApp(a.dataset.origen || 'otro')
    }
    document.addEventListener('click', onClick)
    loadGoogleAnalytics()
    return () => document.removeEventListener('click', onClick)
  }, [])

  return (
    <CurrencyProvider>
      <ToastProvider>
        <AppRoutes />
        <Analytics />
      </ToastProvider>
    </CurrencyProvider>
  )
}
