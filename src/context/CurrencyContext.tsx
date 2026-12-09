import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { formatDOP } from '@/utils/format'

// Tasas de respaldo (1 DOP = X). Aproximadas: solo se usan si falla la consulta en vivo.
const FALLBACK_RATES: Record<string, number> = { DOP: 1, USD: 0.0165, EUR: 0.0142, CAD: 0.0228, GBP: 0.0123, MXN: 0.3, COP: 68 }
const RATES_URL = 'https://open.er-api.com/v6/latest/DOP' // gratis, sin API key
const CACHE_KEY = 'ws-rates'
const CURRENCY_KEY = 'ws-currency'
const CACHE_MS = 12 * 60 * 60 * 1000

interface CurrencyValue {
  currency: string
  setCurrency: (c: string) => void
  rates: Record<string, number>
  live: boolean
  /** Convierte un monto en DOP a la moneda elegida y lo formatea */
  format: (dop: number) => string
}

const CurrencyContext = createContext<CurrencyValue | null>(null)

export const useCurrency = () => {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error('useCurrency debe usarse dentro de <CurrencyProvider>')
  return ctx
}

const safeGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const safeSet = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* modo privado */ } }

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState('DOP')
  const [rates, setRates] = useState(FALLBACK_RATES)
  const [live, setLive] = useState(false)

  useEffect(() => {
    // Se lee tras montar para coincidir con el HTML prerenderizado (siempre en DOP)
    const saved = safeGet(CURRENCY_KEY)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setCurrencyState(saved)
    try {
      const cached = JSON.parse(safeGet(CACHE_KEY) || 'null') as { time: number; rates: Record<string, number> } | null
      if (cached && Date.now() - cached.time < CACHE_MS) { setRates(cached.rates); setLive(true); return }
    } catch { /* caché corrupta: se ignora */ }
    const ctrl = new AbortController()
    fetch(RATES_URL, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: { result?: string; rates?: Record<string, number> }) => {
        if (d.result === 'success' && d.rates) {
          setRates(d.rates); setLive(true)
          safeSet(CACHE_KEY, JSON.stringify({ time: Date.now(), rates: d.rates }))
        }
      })
      .catch(() => { /* se queda con las tasas de respaldo */ })
    return () => ctrl.abort()
  }, [])

  const setCurrency = useCallback((c: string) => { setCurrencyState(c); safeSet(CURRENCY_KEY, c) }, [])

  const format = useCallback((dop: number) => {
    if (currency === 'DOP') return formatDOP(dop)
    const rate = rates[currency] ?? FALLBACK_RATES[currency]
    if (!rate) return formatDOP(dop)
    try {
      return new Intl.NumberFormat('es-DO', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.round(dop * rate))
    } catch { return `${Math.round(dop * rate)} ${currency}` }
  }, [currency, rates])

  const value = useMemo(() => ({ currency, setCurrency, rates, live, format }), [currency, setCurrency, rates, live, format])
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}
