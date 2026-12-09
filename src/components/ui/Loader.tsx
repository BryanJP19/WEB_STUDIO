import './ui.css'

export function Spinner({ size = 20, label }: { size?: number; label?: string }) {
  return (
    <span className="spinner" style={{ width: size, height: size }} role={label ? 'status' : undefined} aria-hidden={label ? undefined : true}>
      {label && <span className="sr-only">{label}</span>}
    </span>
  )
}

/** Indicador de carga a pantalla o bloque completo */
export function Loader({ label = 'Cargando…', fullscreen }: { label?: string; fullscreen?: boolean }) {
  return (
    <div className={fullscreen ? 'loader loader--full' : 'loader'} role="status" aria-live="polite">
      <Spinner size={28} />
      <span>{label}</span>
    </div>
  )
}
