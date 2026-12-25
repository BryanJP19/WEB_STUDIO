import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { isLang, LanguageContext, type Dictionary, type Lang } from './language'
import { createTranslator } from './translator'

const KEY = 'ws-lang'
// Cada diccionario se descarga solo cuando alguien elige ese idioma
const loaders: Record<Exclude<Lang, 'es'>, () => Promise<{ default: Dictionary }>> = {
  en: () => import('./en.json'),
  fr: () => import('./fr.json'),
  ht: () => import('./ht.json'),
}

function initialLang(): Lang {
  const fromUrl = new URLSearchParams(location.search).get('lang') // enlaces compartidos: ?lang=en
  if (isLang(fromUrl)) return fromUrl
  try { const saved = localStorage.getItem(KEY); if (isLang(saved)) return saved } catch { /* modo privado */ }
  return 'es'
}

/** Idioma del sitio público. El HTML prerenderizado (y lo que lee Google) sigue en español. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('es')
  const translator = useRef<ReturnType<typeof createTranslator> | null>(null)

  // Se lee tras montar para coincidir con el HTML prerenderizado
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setLangState(initialLang()) }, [])

  useEffect(() => {
    if (lang === 'es' && !translator.current) return
    let alive = true
    const load = lang === 'es' ? Promise.resolve(null) : loaders[lang]().then((m) => m.default)
    load.then((dict) => {
      if (!alive) return
      translator.current ??= createTranslator()
      translator.current.apply([document.getElementById('root')!, document.head.querySelector('title')!.parentNode!], dict)
      document.documentElement.lang = lang === 'es' ? 'es-DO' : lang
    }).catch(() => { if (alive) setLangState('es') }) // sin conexión: se queda en español
    return () => { alive = false }
  }, [lang])

  useEffect(() => () => { translator.current?.stop(); translator.current = null; document.documentElement.lang = 'es-DO' }, [])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try { localStorage.setItem(KEY, l) } catch { /* modo privado */ }
  }, [])
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
