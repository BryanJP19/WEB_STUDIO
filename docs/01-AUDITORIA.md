# Fase 1 · Auditoría técnica del repositorio (estado inicial)

Fecha: 2026-12-09 · Rama auditada: `main` (commit `cd32e3e`)

## 1. Resumen

El sitio es una **landing page de una sola página** hecha con React 18 + Vite 5, en JavaScript,
publicada en Vercel. Está bien construida para su alcance: prerenderiza el HTML en el build,
sirve la tipografía localmente, comprime las imágenes y es accesible por teclado. No tiene
rutas, backend, base de datos, ni TypeScript.

| Aspecto | Estado |
| --- | --- |
| Framework | React 18.3 + Vite 5.4 (JS, sin TypeScript) |
| Rutas | Ninguna. Navegación por anclas (`#paquetes`, `#faq`...) |
| Estilos | CSS plano por componente + `variables.css` (paleta **azul marino + cian**) |
| Dependencias | `react`, `react-dom`, `@vercel/analytics`, `@fontsource/plus-jakarta-sans` |
| Backend | No existe. Formularios abren WhatsApp con el mensaje escrito |
| SEO | Prerender del HTML, `canonical`, Open Graph, `ProfessionalService` + `FAQPage` JSON-LD, sitemap de 1 URL |
| Build | `npm run build` OK · `npm run lint` OK · `npm audit` 0 vulnerabilidades en producción |
| Vercel | Compatible (salida estática `dist/`) |

## 2. Estructura inicial

```
index.html            plantilla con meta tags fijos y <!--app-html-->
scripts/prerender.js  inserta el HTML renderizado en dist/index.html
src/
  App.jsx             compone todas las secciones + modal
  main.jsx            hydrate (prod) / render (dev)
  entry-server.jsx    renderToString + FAQ schema
  analytics.js        evento "WhatsApp" con origen
  context/CurrencyContext.jsx   conversión DOP → otras monedas (open.er-api.com)
  data/content.js     TODO el contenido: WhatsApp, paquetes, mantenimiento, sectores, pasos, FAQ, proyectos
  components/         Navbar, Hero, InvestmentPackages, PortfolioCases, Sectors, Process, FAQ, ContactModal, Footer, WhatsAppButton, CurrencySelect
  styles/             un CSS por bloque + variables.css + global.css
public/               capturas .webp (1200 px y 640 px), og-image.png, favicon.svg, robots.txt, sitemap.xml
```

## 3. Lo que funciona y se conserva

- Prerenderizado para SEO y vistas previas de WhatsApp (se amplía a todas las rutas).
- Proyectos reales del portafolio con capturas optimizadas: **JP Art Design**, **DJ Casper**, **Dra. Mely Santos**.
- Paquetes RD$4,500 / RD$8,500 / RD$15,000–25,000 y mantenimiento RD$500 / RD$1,000 / RD$2,000.
- Selector de moneda con tasas en vivo y respaldo; el precio final siempre en DOP.
- Medición de clics a WhatsApp por origen (`data-origen`) con Vercel Analytics.
- Modal accesible (trampa de foco, Escape, restauración del foco, bloqueo de scroll).
- Tipografía Plus Jakarta Sans autoalojada.
- Sectores, proceso de trabajo y preguntas frecuentes (el texto se reutiliza).

## 4. Problemas detectados

### Código
1. **Icono de WhatsApp simplificado a mano** (`WhatsAppButton.jsx`): el `path` del SVG tiene
   valores con formato manual (`1.500`, `.300.200`) y no es el trazado de marca; se reemplaza por
   un componente de icono reutilizable.
2. `InvestmentPackages` usa `<span id="servicios">` y `<span id="mantenimiento">` vacíos como anclas
   y cambia el contenido según el hash: frágil y confuso (el menú "Mantenimiento" muestra la misma sección).
3. `Footer.jsx` y `WhatsAppButton.jsx` importan `Modal.css` para estilos que no son del modal.
4. Comentarios `TODO` en `content.js` (texto y stack de JP Art sin confirmar).
5. Sin TypeScript: los datos de precios y proyectos no tienen contrato de tipos.

### Funcionalidad incompleta
- No existen páginas por servicio, por proyecto, "Nosotros", contacto, cotizador ni páginas legales.
- El formulario solo abre WhatsApp: no registra prospectos, no valida formato de teléfono.
- No hay panel administrativo ni base de datos.

### Responsive
- El menú solo se muestra completo a partir de 1200 px (antes, hamburguesa). Correcto, pero con
  más páginas el menú necesita agruparse (Servicios ▸ submenú).
- `hero__inner` usa un cálculo de márgenes manual que desalinea el hero respecto al resto en pantallas intermedias.

### Accesibilidad
- No hay enlace "Saltar al contenido".
- El menú móvil no se cierra con Escape ni bloquea el foco.
- Iconos de sector son emojis (lectores de pantalla los anuncian si no se ocultan; aquí sí se ocultan: OK).
- Contraste correcto en la paleta actual.

### SEO
- Una sola URL indexable: imposible posicionar búsquedas específicas ("tienda online República Dominicana", "sistema web a medida").
- `sitemap.xml` fijo con una URL y fecha manual.
- Sin `twitter:title/description`, sin `BreadcrumbList`, sin `Service` schema.
- `robots.txt` no excluye rutas privadas (aún no existen).

### Identidad visual
- El sitio actual usa **azul marino (#0b1120) + cian (#0ea5e9)**. En el repositorio **no hay ningún
  naranja**. El encargo pide naranja, negro y neutros: se migra la paleta a negro cálido + naranja
  (ver `docs/03-DISENO.md`) conservando la tipografía, el tono y la estructura de las tarjetas.
  **Actualización:** el propietario pidió conservar la paleta original; se restauró azul marino + cian.

## 5. Otras ramas del repositorio (no se tocan)
- `claude/optimistic-darwin-7mvgu4`: proyecto *BarberFlow* (API Express + reservas). Independiente.
- `claude/exciting-allen-q02zp0`: calendario de Instagram. Independiente.
- `Main2`: versión anterior con menos código.

## 6. Plan de modernización (fases)

| Fase | Entrega |
| --- | --- |
| 1 | Esta auditoría |
| 2 | Migración a TypeScript + React Router, tokens de diseño naranja/negro, nueva home con las 16 secciones |
| 3 | Rutas de servicios, portafolio, nosotros, contacto, legales; SEO por página; prerender multi-ruta; sitemap generado |
| 4 | Biblioteca de componentes (layout, ui, sections, business) |
| 5 | Cinco plantillas sectoriales configurables (`/plantillas`) |
| 6 | Cotizador con reglas centrales, Zod + React Hook Form, WhatsApp y registro en Supabase |
| 7 | Panel `/admin` privado: dashboard, clientes, proyectos, cotizaciones, finanzas, servicios, plantillas, mantenimiento, configuración |
| 8 | Esquema SQL normalizado con RLS en `supabase/migrations` |
| 9 | SEO técnico, cabeceras de seguridad, rendimiento (code splitting del panel) |
| 10 | Pruebas (Vitest + recorrido con navegador), documentación y guía de despliegue |

Decisiones técnicas:
- **No se migra a Next.js.** Vite + prerender propio cubre SEO; el panel es una SPA protegida.
- **Motion no se instala**: las animaciones necesarias (entrada de secciones, hover) se resuelven
  con CSS y respetan `prefers-reduced-motion`. Ahorra ~35 KB de JS en todas las páginas.
- **Sin Tailwind**: CSS moderno con tokens (`custom properties`), capas y BEM.
