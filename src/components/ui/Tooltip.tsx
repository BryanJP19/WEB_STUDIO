import { useId, type ReactElement, cloneElement } from 'react'
import './ui.css'

/** Tooltip accesible por hover y foco. El hijo debe ser un elemento enfocable. */
export function Tooltip({ text, children }: { text: string; children: ReactElement<Record<string, unknown>> }) {
  const id = useId()
  return (
    <span className="tooltip">
      {cloneElement(children, { 'aria-describedby': id })}
      <span role="tooltip" id={id} className="tooltip__bubble">{text}</span>
    </span>
  )
}
