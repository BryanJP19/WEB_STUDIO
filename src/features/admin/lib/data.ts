import { useEffect, useState, type DependencyList } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/services/supabase'

interface PgError { message: string; code?: string; details?: string | null }
type Result = { data: unknown; error: PgError | null }

/** Traduce los errores de PostgreSQL/PostgREST más comunes a mensajes claros */
export function translateError(e: PgError | Error | unknown): string {
  const err = e as PgError
  switch (err?.code) {
    case '23503': return 'No se puede completar: hay registros relacionados (por ejemplo, proyectos o cotizaciones de este cliente).'
    case '23505': return 'Ya existe un registro con ese valor único (por ejemplo, el mismo slug).'
    case '23514': return 'Algún valor no es válido (montos negativos, fechas invertidas o un estado no permitido).'
    case '23502': return 'Falta un campo obligatorio.'
    case '42501': return 'Tu usuario no tiene permiso para esta acción. Comprueba que tu perfil tenga rol admin.'
    case 'PGRST301': return 'La sesión caducó. Vuelve a iniciar sesión.'
    case 'PGRST202': return 'Falta una función en la base de datos: ejecuta todas las migraciones de supabase/migrations (ver docs/SUPABASE.md).'
    case 'P0002': return 'El registro ya no existe. Recarga la página.'
  }
  return err?.message ?? 'Error desconocido'
}

/**
 * Carga datos de Supabase y recarga cuando cambian las dependencias.
 * `loading` se calcula comparando la clave de la última respuesta con la actual,
 * sin estados intermedios dentro del efecto.
 */
export function useQuery<T>(run: (sb: SupabaseClient) => PromiseLike<Result>, deps: DependencyList) {
  const [tick, setTick] = useState(0)
  const key = JSON.stringify([...deps, tick])
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string | null }>({ key: null, data: null, error: null })

  useEffect(() => {
    let alive = true
    getSupabase()
      .then((sb) => run(sb))
      .then(
        ({ data, error }) => { if (alive) setState({ key, data: (data ?? null) as T | null, error: error ? translateError(error) : null }) },
        (e: unknown) => { if (alive) setState({ key, data: null, error: translateError(e) }) },
      )
    return () => { alive = false }
    // `run` cambia en cada render; la clave resume sus dependencias reales
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { data: state.data, error: state.error, loading: state.key !== key, reload: () => setTick((t) => t + 1) }
}

/** Ejecuta una escritura y lanza un Error con mensaje legible si falla */
export async function mutate<T = unknown>(run: (sb: SupabaseClient) => PromiseLike<Result>): Promise<T | null> {
  const sb = await getSupabase()
  const { data, error } = await run(sb)
  if (error) throw new Error(translateError(error))
  return (data ?? null) as T | null
}

/** Limpia valores de formulario: '' → null, números como number */
export function cleanValues(values: Record<string, unknown>, numeric: string[] = [], booleans: string[] = []) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (booleans.includes(k)) out[k] = Boolean(v)
    else if (typeof v === 'string') {
      const t = v.trim()
      out[k] = t === '' ? null : numeric.includes(k) ? Number(t) : t
    } else out[k] = v ?? null
  }
  return out
}
