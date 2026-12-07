// Punto de entrada para prerenderizar la página a HTML durante el build (ver scripts/prerender.js)
import { renderToString } from 'react-dom/server'
import App from './App.jsx'
import { CurrencyProvider } from './context/CurrencyContext.jsx'
import { faqs } from './data/content.js'

export const render = () => renderToString(<CurrencyProvider><App /></CurrencyProvider>)

// Datos estructurados de las preguntas frecuentes (Google), generados desde content.js
export const faqSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
})
