# Arquitectura

## Decisiones

| Decisión | Motivo |
|---|---|
| **React 18 + Vite + TypeScript** (se mantiene, sin Next.js) | El sitio ya era React/Vite. Migrar a Next.js no aporta lo suficiente para un sitio de este tamaño y cambiaría hosting y forma de trabajo. Las necesidades de SEO se cubren con prerender propio. |
| **Prerender propio** (`scripts/prerender.mjs`) | Cada ruta pública se genera como HTML completo (contenido + `<head>`): Google y las vistas previas de WhatsApp/redes leen el contenido sin ejecutar JavaScript. Luego React hidrata. |
| **CSS propio con tokens** (sin Tailwind) | Requisito del encargo. Variables en `src/styles/tokens.css`, `@layer reset, base, components, utilities` para controlar la cascada. |
| **Sin librería de animaciones** | Las transiciones se hacen con CSS y respetan `prefers-reduced-motion`. Ahorra ~40 kB. |
| **react-hook-form + zod** solo donde hay formularios | Se cargan en un chunk aparte después de la hidratación (`ClientOnly` + `lazy`). |
| **Supabase opcional y bajo demanda** | El cliente se importa dinámicamente (chunk `supabase`, ~60 kB gzip) solo al enviar un formulario o abrir `/admin`. Sin variables de entorno, nada se simula: se ofrece WhatsApp y el panel lo indica. |
| **Panel y demos fuera del bundle público** | `/admin/*` y `/plantillas/:id` se cargan con `lazy()` y se sirven desde `app.html` (no indexable). |

## Flujo de build

```
npm run build
  ├─ vite build                          → dist/ (cliente)
  ├─ vite build --ssr src/entry-server   → dist-ssr/ (render en Node)
  └─ node scripts/prerender.mjs          → dist/<ruta>.html, 404.html, app.html,
                                            sitemap.xml, robots.txt, precarga de fuentes
```

`main.tsx` hidrata solo si el HTML corresponde a la ruta actual (`data-ssr-path`); si no (p. ej. `/admin` servido desde `app.html`), monta desde cero. Así no hay errores de hidratación.

En Vercel (`vercel.json`): `cleanUrls`, reescritura de `/admin/*` y `/plantillas/:id` a `/app.html`, cabeceras de seguridad (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy), caché inmutable para `/assets` y `X-Robots-Tag: noindex` en `/admin`.

## Estructura de carpetas

```
.
├─ docs/                      Documentación (auditoría, arquitectura, diseño, Supabase…)
├─ public/                    Favicon, imagen OG, capturas .webp del portafolio
├─ scripts/prerender.mjs      Prerender + sitemap + robots
├─ supabase/
│  ├─ migrations/             Esquema SQL (tablas, RLS, vistas, triggers)
│  └─ seed.sql                Datos iniciales (servicios, plantillas, configuración)
├─ src/
│  ├─ main.tsx                Entrada del navegador (estilos globales → App → hidratar/montar)
│  ├─ entry-server.tsx        Render para el prerender
│  ├─ App.tsx                 Proveedores (moneda, toasts), rutas, analítica
│  ├─ routes/                 AppRoutes y lista de rutas prerenderizadas
│  ├─ layouts/SiteLayout.tsx  Navbar + footer + WhatsApp flotante del sitio público
│  ├─ pages/                  Páginas públicas (home, servicios, portafolio, legales, plantillas…)
│  ├─ components/
│  │  ├─ ui/                  Button, Card, Badge, Modal, campos, Accordion, Tabs, Toast…
│  │  ├─ layout/              Navbar, MobileMenu, Footer, Container, SectionWrapper, Breadcrumbs…
│  │  ├─ sections/            Hero, Services, Portfolio, Pricing, FAQ, Contact, CTA…
│  │  ├─ business/            ServiceCard, PriceCard, ProductCard, WhatsAppButton… (+ forms.ts)
│  │  └─ ClientOnly.tsx       Renderiza contenido solo en el navegador (lazy sin errores de SSR)
│  ├─ features/
│  │  ├─ site/                Secciones con datos del estudio (precios, contacto, CTA)
│  │  ├─ quote/               Cotizador: reglas (calculator.ts), esquema, resumen, UI
│  │  ├─ templates/           5 plantillas sectoriales + registro (ver docs/PLANTILLAS.md)
│  │  └─ admin/               Panel privado: auth, layout, CRUD genérico, páginas, lib
│  ├─ config/                 site.ts (marca y contacto), pricing.ts (precios y reglas), env.ts
│  ├─ data/                   Contenido: servicios, proyectos verificados, textos de la home
│  ├─ seo/                    head.ts (meta/OG/Twitter/canonical), schema.ts (JSON-LD), Seo.tsx
│  ├─ services/               whatsapp, leads, supabase, analytics, integraciones
│  ├─ context/                CurrencyContext (RD$/US$/€)
│  ├─ styles/                 tokens.css, base.css
│  ├─ types/                  Tipos compartidos
│  └─ utils/                  Formato (RD$, fechas), validación, cn()
├─ vercel.json
└─ .env.example
```

## Dónde cambiar cada cosa

| Quiero cambiar… | Archivo |
|---|---|
| Nombre, WhatsApp, correo, redes | `src/config/site.ts` |
| Precios de paquetes, mantenimiento y reglas del cotizador | `src/config/pricing.ts` |
| Servicios y sus páginas | `src/data/services.ts` |
| Proyectos del portafolio | `src/data/projects.ts` (solo información verificada) + imágenes en `public/` |
| Textos de la home (sectores, proceso, FAQ, testimonios) | `src/data/content.ts` |
| Menú | `navigation` en `src/data/content.ts` |
| Colores, tipografía, espacios | `src/styles/tokens.css` |
| Rutas | `src/routes/AppRoutes.tsx` y `src/routes/paths.ts` (prerender/sitemap) |

## Datos y privacidad

- Testimonios: la lista está vacía y la sección se oculta. Añade solo testimonios reales con permiso del cliente.
- Formularios: honeypot anti-bots, validación en cliente (zod) y en base de datos (`check`), `request_id` único contra duplicados.
- Política de privacidad redactada según la Ley 172-13 (RD); revisarla con un profesional si el negocio crece.
