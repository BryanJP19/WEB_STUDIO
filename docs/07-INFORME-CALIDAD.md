# Informe de calidad — revisión independiente (9 dic 2026)

Revisión crítica de la versión 2.0 tras su implementación. Cada punto marcado como **corregido** se comprobó después del cambio; lo que no se pudo comprobar se dice explícitamente.

## 1. Cómo se revisó

| Comprobación | Herramienta | Resultado final |
|---|---|---|
| Tipos | `tsc --noEmit` (modo estricto) | 0 errores |
| Estilo y reglas de React | `eslint .` | 0 avisos |
| Pruebas unitarias | Vitest (7 archivos) | 28/28 |
| Build + prerender | `npm run build` | 18 rutas + 404 + app.html + sitemap |
| Rutas públicas, escritorio y móvil (390 px) | Playwright | todas cargan, sin errores de hidratación |
| Móvil pequeño (320 px) | Playwright, medición de desbordes | sin desbordes (tras corregir 2) |
| Accesibilidad | axe-core (WCAG 2 A/AA + buenas prácticas), 12 páginas | 0 incidencias |
| Rendimiento | Playwright, LCP/CLS en local | LCP 0,46–0,89 s, CLS 0 |
| Cotizador y contacto | Playwright (validación, envío, WhatsApp) | funcionan |
| 5 plantillas | Playwright (pedido, búsqueda, carrito) | funcionan |
| Panel `/admin` | Playwright con Supabase **simulado** dentro de la prueba | todas las pantallas y escrituras OK |
| SQL y RLS | PostgreSQL local (PGlite) con el esquema `auth` simulado | migraciones re-ejecutables, RLS correcta |
| Dependencias | `npm audit` | 0 vulnerabilidades |

## 2. Problemas encontrados y corregidos

| # | Tipo | Problema | Corrección | Verificado |
|---|---|---|---|---|
| 1 | Petición del propietario | La paleta se había cambiado a negro + naranja | Restaurada la paleta original: azul marino `#0b1120`/`#1e293b`, cian `#0ea5e9`/`#38bdf8`, degradado `#0284c7 → #38bdf8`, texto `#f8fafc`/`#94a3b8`; «\| Web Studio» en cian como en el logo original; secciones claras pasan a oscuras como antes; `theme-color` `#0b1120` | axe sin incidencias; capturas revisadas |
| 2 | Integridad de datos | Guardar una cotización hacía 3 peticiones (cabecera, borrar partidas, insertar partidas): si fallaba la última, la cotización quedaba **sin partidas** | Nueva función SQL `save_quotation` (migración `20261210000000_guardar_cotizacion.sql`) que lo hace en **una transacción** | PGlite: guardado correcto; partida inválida ⇒ no cambia nada; usuario no admin y anónimo rechazados; panel envía una sola llamada |
| 3 | Responsive | A 320 px el botón de menú quedaba recortado 15 px en todas las páginas | Logo y separación algo menores bajo 360 px (sin ocultar la marca) | Medido a 320 px |
| 4 | Responsive | Plantilla Barbería desbordaba a 320 px (cuadrícula de estilos) | `minmax(0, 1fr)` y tamaño de letra fluido | Medido a 320 px |
| 5 | Responsive | Pestañas de Finanzas cortadas en móvil sin indicio de que había más | Etiquetas más cortas («Por mes», «Por proyecto») y menos relleno en pantallas estrechas | Prueba del panel |
| 6 | Rendimiento | La portada descargaba la validación de formularios (132 kB sin comprimir) aunque nadie llegase al formulario | `ClientOnly whenVisible`: se monta al acercarse a la sección (o al entrar por `#contacto`) | Portada: 245 kB → 201 kB transferidos; formulario aparece al bajar |
| 7 | Navegación | Enlaces internos del panel con `<a>` + `preventDefault` (Ctrl+clic no abría pestaña) y uno que recargaba toda la aplicación | Sustituidos por `Link` del router | Typecheck + prueba del panel |
| 8 | SEO | Páginas `noindex` (404, panel, demos) declaraban URL canónica (la 404 apuntaba a `/404`, que no existe) | Sin canónica cuando la página no es indexable; prueba unitaria añadida | Test |
| 9 | SEO | Cabecera `X-Robots-Tag: noindex` solo cubría `/admin/…`, no `/admin` | Patrón `/admin/:path*` y también `/plantillas/:id` | Revisión de `vercel.json` (no comprobable sin desplegar) |
| 10 | Código innecesario | `Card`, `Tooltip` y `Gallery` no se usaban en ninguna página (nunca probados; `Gallery` usaba un patrón de accesibilidad ya descartado) | Eliminados con su CSS y su documentación (recuperables del historial de git) | Typecheck + build |
| 11 | Honestidad de datos | Con el servicio de tasas caído, los precios en otra moneda usaban una tasa fija sin decirlo | El aviso indica «tasa de referencia: no se pudo obtener la del día» | Probado sin conexión al servicio |

## 3. Revisado y sin problemas

- **Botones y enlaces:** todos navegan, envían o abren WhatsApp; no hay `href="#"`, manejadores vacíos ni `TODO` en el código.
- **Formularios:** contacto y cotizador guardan en Supabase si está configurado y, si no, **lo dicen** y ofrecen WhatsApp (no simulan el guardado). Honeypot anti-bots activo. Los formularios de las plantillas son demos que solo generan el mensaje de WhatsApp, y lo indican.
- **Seguridad:** ninguna clave secreta en código ni en el build; `.env*` ignorado; solo la clave anon en el navegador; RLS en todas las tablas; el público solo puede **insertar** solicitudes; un usuario no puede darse rol admin; sin `dangerouslySetInnerHTML`; el JSON-LD escapa `<`; CSP sin scripts en línea; enlaces externos con `noopener`.
- **Panel:** los textos que prometen cosas son ciertos (los servicios sí se sugieren en el editor de cotizaciones; la configuración sí se usa en cotizaciones e impresión).
- **Rutas inexistentes:** muestran «Esta página no existe» con `noindex`.

## 4. Limitaciones conocidas (no corregidas, con motivo)

- **Precios en dos lugares:** la web pública usa `src/config/pricing.ts`; el panel usa la tabla `services`. Unificarlo exige que la web pública lea la base de datos en el build (más complejidad y dependencia de Supabase para publicar). Están alineados en `seed.sql`; si cambias uno, cambia el otro.
- **Spam en solicitudes:** el honeypot frena bots simples, pero alguien puede insertar solicitudes directamente con la clave anon (es pública por diseño). Las restricciones de longitud limitan el daño. Solución recomendada si ocurre: Cloudflare Turnstile o la CAPTCHA de Supabase Auth (gratuitas), que requieren crear una cuenta.
- **Demos de plantillas** (`/plantillas/:id`) no se prerenderizan: son `noindex` y están bloqueadas en `robots.txt`, así que no afecta al SEO.
- **Vista previa local:** `vite preview` responde 200 a rutas inexistentes; en Vercel se sirve `404.html` con estado 404 (configuración estándar, no comprobable sin desplegar).

## 5. Lo que depende de credenciales o acciones externas

| Función | Requiere | Estado sin ella |
|---|---|---|
| Guardar solicitudes del cotizador y contacto | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` y ejecutar las **2 migraciones** + `seed.sql` | Se ofrece WhatsApp; el visitante ve que no se registró |
| Panel `/admin` completo | Lo anterior + crear usuario y darle rol `admin` (docs/SUPABASE.md) + desactivar registros públicos | Muestra «Backend no configurado» |
| Guardar cotizaciones | La migración `20261210000000_guardar_cotizacion.sql` | El panel muestra «Falta una función en la base de datos…» |
| Google Analytics 4 | `VITE_GA_MEASUREMENT_ID` | No se carga |
| Google Search Console | Verificación por DNS o `VITE_GSC_VERIFICATION` | — |
| Vercel Analytics | Activarlo en el proyecto de Vercel | El script responde 404 (inofensivo) |
| Tasas de cambio | Ninguna (servicio público open.er-api.com) | Tasa de referencia con aviso |
| Correo de contacto | Rellenar `site.email` en `src/config/site.ts` | No se muestra |

## 6. Verificación en Supabase real (proyecto `web-studio`, plan gratuito)

Se creó un proyecto nuevo (el existente `jp-art-desing` es de un cliente y **no se tocó**) y se aplicaron las 3 migraciones y `seed.sql`.

- **Analizador de seguridad de Supabase:** detectó 2 funciones sin `search_path` fijo y 2 funciones internas invocables desde la API → corregido en `20261211000000_endurecer_seguridad.sql`. Queda 1 aviso intencionado: `is_admin()` es invocable por usuarios con sesión (las políticas RLS la necesitan y solo revela si el propio usuario es admin).
- **Permisos en la base real (14 pruebas, dentro de una transacción revertida):** el visitante anónimo solo inserta solicitudes; no lee solicitudes ni clientes, no fuerza estados ni llama funciones internas; un usuario sin rol admin no ve nada ni puede ascenderse; el admin gestiona todo; saldos, totales de cotización, guardado atómico y bitácora correctos.
- **API pública real con la clave publishable:** lecturas de `clients` y `leads` → `permission denied`; `rpc/is_admin` → denegado.
- **Sitio compilado contra la base real (navegador):** el formulario de contacto y el cotizador guardan la solicitud (HTTP 201) con todos sus datos, incluida la estimación.
- **Pendiente del propietario:** el registro público de usuarios está **activado** en Supabase (Authentication → Sign In / Providers). No da acceso a datos (los nuevos usuarios son `viewer`), pero debe desactivarse.
