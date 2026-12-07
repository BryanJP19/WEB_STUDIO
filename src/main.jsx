import React from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.jsx'
import { CurrencyProvider } from './context/CurrencyContext.jsx'
// Tipografía servida desde el propio sitio (sin depender de Google Fonts; solo alfabeto latino: incluye á, é, ñ...)
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import '@fontsource/plus-jakarta-sans/latin-800.css'
import './styles/variables.css'
import './styles/global.css'
const root = document.getElementById('root')
const app = <CurrencyProvider><App /></CurrencyProvider>
// En producción el HTML ya viene prerenderizado (scripts/prerender.js): React solo lo activa.
// En desarrollo (npm run dev) el contenedor está vacío y se dibuja desde cero.
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
