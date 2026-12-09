import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
// Tipografía autoalojada (solo alfabeto latino: incluye á, é, ñ)
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import '@fontsource/plus-jakarta-sans/latin-800.css'
import './styles/tokens.css'
import './styles/base.css'
// App se importa DESPUÉS de los estilos globales: así el orden de @layer queda fijado por base.css
import App from './App'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
)
// Páginas públicas: el HTML viene prerenderizado y React solo lo activa.
// Panel, demos y desarrollo: el contenedor está vacío y se dibuja desde cero.
// Si el servidor devolvió el HTML de otra ruta (p. ej. un fallback), se dibuja desde cero.
const ssrPath = root.dataset.ssrPath
const path = location.pathname.replace(/\/$/, '') || '/'
if (root.firstElementChild && (ssrPath === path || ssrPath === '/404')) hydrateRoot(root, app)
else { root.textContent = ''; createRoot(root).render(app) }
