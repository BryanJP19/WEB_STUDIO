import { Globe } from 'lucide-react'
import { googleTranslateUrl, isLang, languages, useLanguage } from './language'
import './language.css'

const OTHER = 'otro'

/** Selector de idioma. «Otro idioma» abre la página en Google Traductor. */
export function LanguageSelect() {
  const { lang, setLang } = useLanguage()
  const onChange = (value: string) => {
    if (isLang(value)) { setLang(value); return }
    const known = languages.map((l) => l.code as string)
    // Primer idioma del navegador que la web no traduce; allí se puede cambiar por cualquier otro
    const target = navigator.languages.find((l) => !known.includes(l.split('-')[0]!)) ?? 'de'
    window.open(googleTranslateUrl(location.href, target), '_blank', 'noopener')
  }
  return (
    <div className="lang" translate="no" data-i18n-skip="">
      <Globe size={20} aria-hidden="true" />
      <span className="lang__code" aria-hidden="true">{lang.toUpperCase()}</span>
      <select className="lang__select" aria-label="Idioma / Language" value={lang} onChange={(e) => onChange(e.target.value)}>
        {languages.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>)}
        <option value={OTHER}>Other / Otro idioma (Google)…</option>
      </select>
    </div>
  )
}
