import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

const noop = () => () => {}

interface ClientOnlyProps {
  children: ReactNode
  fallback: ReactNode
  /**
   * Monta el contenido solo cuando el bloque se acerca a la pantalla (600 px antes).
   * Así un formulario al final de la página no descarga su JavaScript si nadie llega a él.
   */
  whenVisible?: boolean
}

/**
 * Renderiza `children` solo en el navegador. En el prerender y durante la hidratación
 * se muestra `fallback` (mismo HTML en ambos lados, sin errores de hidratación) y,
 * acto seguido —o al acercarse a la pantalla con `whenVisible`—, React monta el contenido real.
 * Útil para componentes cargados con lazy().
 */
export function ClientOnly({ children, fallback, whenVisible = false }: ClientOnlyProps) {
  const isClient = useSyncExternalStore(noop, () => true, () => false)
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!whenVisible || !el) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect() }
    }, { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [whenVisible])

  const ready = isClient && (!whenVisible || near)
  const content = ready ? <Suspense fallback={fallback}>{children}</Suspense> : fallback
  return whenVisible ? <div ref={ref}>{content}</div> : <>{content}</>
}
