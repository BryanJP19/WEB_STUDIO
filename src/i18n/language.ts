import { createContext, useContext } from 'react'

export type Dictionary = Record<string, string>

/** Idiomas con traducción propia. El español es el original y no necesita diccionario. */
export const languages = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'ht', label: 'Kreyòl ayisyen' },
] as const
export type Lang = (typeof languages)[number]['code']

export const isLang = (v: string | null): v is Lang => languages.some((l) => l.code === v)

interface LanguageValue { lang: Lang; setLang: (l: Lang) => void }

export const LanguageContext = createContext<LanguageValue>({ lang: 'es', setLang: () => {} })
export const useLanguage = () => useContext(LanguageContext)

/** Abre la página actual en Google Traductor, que ofrece todos los demás idiomas */
export function googleTranslateUrl(href: string, target: string) {
  const u = new URL(href)
  u.searchParams.delete('lang')
  return `https://translate.google.com/translate?sl=es&tl=${encodeURIComponent(target)}&u=${encodeURIComponent(u.href)}`
}
