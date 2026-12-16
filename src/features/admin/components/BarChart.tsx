import { useState } from 'react'
import { niceScale } from '../lib/chart'

export interface BarSeries { name: string; /** variable CSS del color, p. ej. var(--chart-income) */ color: string }
export interface BarGroup { label: string; fullLabel: string; values: number[] }

interface Props {
  title: string
  series: BarSeries[]
  data: BarGroup[]
  /** Formato largo (tooltip y tabla) */
  format: (n: number) => string
  /** Formato corto (eje) */
  formatAxis: (n: number) => string
  /** Filas extra del tooltip y de la tabla, calculadas por grupo (p. ej. «Neto») */
  extra?: { name: string; value: (g: BarGroup) => number }
}

/**
 * Barras agrupadas en HTML/CSS (sin librerías). Accesible: cada grupo es
 * enfocable y anuncia sus valores; hay leyenda y vista de tabla.
 */
export function BarChart({ title, series, data, format, formatAxis, extra }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const { max, ticks } = niceScale(Math.max(0, ...data.flatMap((g) => g.values)))
  const pct = (v: number) => (v <= 0 ? 0 : Math.max((v / max) * 100, 0.8)) // un valor > 0 siempre se ve
  const g = active != null ? data[active] : null

  return (
    <figure className="adm-chart">
      <ul className="adm-chart__legend" aria-label="Leyenda">
        {series.map((s) => <li key={s.name}><span className="adm-chart__swatch" style={{ background: s.color }} aria-hidden="true" />{s.name}</li>)}
      </ul>

      <div className="adm-chart__plot">
        <div className="adm-chart__grid" aria-hidden="true">
          {ticks.map((t) => (
            <div key={t} className="adm-chart__tick" style={{ bottom: `${(t / max) * 100}%` }}>
              <span>{formatAxis(t)}</span>
            </div>
          ))}
        </div>

        <div className="adm-chart__cols" role="list" aria-label={title} onMouseLeave={() => setActive(null)}>
          {data.map((grp, i) => (
            <div
              key={grp.label + i}
              role="listitem"
              tabIndex={0}
              className={`adm-chart__col${active === i ? ' is-active' : ''}`}
              aria-label={`${grp.fullLabel}: ${series.map((s, k) => `${s.name} ${format(grp.values[k] ?? 0)}`).join(', ')}${extra ? `, ${extra.name} ${format(extra.value(grp))}` : ''}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              <div className="adm-chart__bars">
                {series.map((s, k) => (
                  <span key={s.name} className="adm-chart__bar" style={{ height: `${pct(grp.values[k] ?? 0)}%`, background: s.color }} />
                ))}
              </div>
              <span className="adm-chart__x" aria-hidden="true">{grp.label}</span>
            </div>
          ))}
        </div>

        {g && active != null && (
          <div
            className={`adm-chart__tip${active >= data.length / 2 ? ' is-right' : ''}`}
            style={active >= data.length / 2
              ? { right: `${((data.length - active - 1) / data.length) * 100}%` }
              : { left: `${(active / data.length) * 100}%` }}
            aria-hidden="true"
          >
            <strong>{g.fullLabel}</strong>
            {series.map((s, k) => (
              <span key={s.name}><i style={{ background: s.color }} />{s.name}<b>{format(g.values[k] ?? 0)}</b></span>
            ))}
            {extra && <span className="adm-chart__tip-extra">{extra.name}<b>{format(extra.value(g))}</b></span>}
          </div>
        )}
      </div>

      <details className="adm-chart__table">
        <summary>Ver como tabla</summary>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <caption className="sr-only">{title}</caption>
            <thead><tr><th scope="col">Mes</th>{series.map((s) => <th key={s.name} scope="col" className="is-end">{s.name}</th>)}{extra && <th scope="col" className="is-end">{extra.name}</th>}</tr></thead>
            <tbody>
              {data.map((grp, i) => (
                <tr key={grp.label + i}>
                  <th scope="row">{grp.fullLabel}</th>
                  {series.map((s, k) => <td key={s.name} data-label={s.name} className="is-end">{format(grp.values[k] ?? 0)}</td>)}
                  {extra && <td data-label={extra.name} className="is-end">{format(extra.value(grp))}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
