// Punto de entrada para prerenderizar la página a HTML durante el build (ver scripts/prerender.js)
import { renderToString } from 'react-dom/server'
import App from './App.jsx'
import { CurrencyProvider } from './context/CurrencyContext.jsx'

export const render = () => renderToString(<CurrencyProvider><App /></CurrencyProvider>)
