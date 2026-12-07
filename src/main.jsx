import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { CurrencyProvider } from './context/CurrencyContext.jsx'
// Tipografía servida desde el propio sitio (sin depender de Google Fonts; solo alfabeto latino: incluye á, é, ñ...)
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import '@fontsource/plus-jakarta-sans/latin-800.css'
import './styles/variables.css'
import './styles/global.css'
createRoot(document.getElementById('root')).render(<CurrencyProvider><App /></CurrencyProvider>)
