import { useMemo } from 'react'
import { useCurrency } from '@/context/CurrencyContext'
import { useLanguage } from '@/i18n/language'
import './business.css'

const MAIN = ['DOP', 'USD', 'EUR', 'CAD', 'GBP', 'MXN', 'COP']
const namesFor = (lang: string) => { try { return new Intl.DisplayNames([lang, 'fr'], { type: 'currency' }) } catch { return null } }

/** Selector de moneda: principales primero y, con tasas en vivo, el resto */
export function CurrencySelect({ id = 'currency' }: { id?: string }) {
  const { currency, setCurrency, rates, live } = useCurrency()
  const { lang } = useLanguage()
  const names = useMemo(() => namesFor(lang), [lang])
  const label = (c: string) => `${c}${names ? ` · ${names.of(c)}` : ''}`
  const others = live ? Object.keys(rates).filter((c) => !MAIN.includes(c)).sort() : []
  return (
    <div className="currency">
      <label htmlFor={id}>Ver precios en</label>
      <select id={id} className="control control--select currency__select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
        <optgroup label="Principales">{MAIN.map((c) => <option key={c} value={c}>{label(c)}</option>)}</optgroup>
        {others.length > 0 && <optgroup label="Otras monedas">{others.map((c) => <option key={c} value={c}>{label(c)}</option>)}</optgroup>}
      </select>
    </div>
  )
}
