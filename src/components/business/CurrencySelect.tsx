import { useCurrency } from '@/context/CurrencyContext'
import './business.css'

const MAIN = ['DOP', 'USD', 'EUR', 'CAD', 'GBP', 'MXN', 'COP']
let names: Intl.DisplayNames | null = null
try { names = new Intl.DisplayNames(['es'], { type: 'currency' }) } catch { names = null }
const label = (c: string) => `${c}${names ? ` · ${names.of(c)}` : ''}`

/** Selector de moneda: principales primero y, con tasas en vivo, el resto */
export function CurrencySelect({ id = 'currency' }: { id?: string }) {
  const { currency, setCurrency, rates, live } = useCurrency()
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
