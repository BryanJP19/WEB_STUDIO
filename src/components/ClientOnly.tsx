import { Suspense, useSyncExternalStore, type ReactNode } from 'react'

const noop = () => () => {}

/**
 * Renderiza `children` solo en el navegador. En el prerender y durante la hidratación
 * se muestra `fallback` (mismo HTML en ambos lados, sin errores de hidratación) y,
 * acto seguido, React monta el contenido real. Útil para componentes cargados con lazy().
 */
export function ClientOnly({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const isClient = useSyncExternalStore(noop, () => true, () => false)
  return isClient ? <Suspense fallback={fallback}>{children}</Suspense> : <>{fallback}</>
}
