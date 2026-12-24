# Bryan Jiménez | Web Studio

Sitio comercial y herramientas internas de **Bryan Jiménez | Web Studio** (páginas web, tiendas online y sistemas web para negocios en República Dominicana).

Producción: <https://web-studio-pied-six.vercel.app/>

- **Sitio público** prerenderizado (SEO): home, 6 páginas de servicio, portafolio con 3 casos verificados, nosotros, contacto, cotizador, plantillas, privacidad y términos.
- **Cotizador** con reglas configurables, desglose, rango estimado y envío por WhatsApp (y registro en Supabase si está configurado).
- **5 plantillas sectoriales** con demo: corporativa, clínica dental, restaurante, barbería y tienda online.
- **Panel privado `/admin`** (Supabase): dashboard, CRM (solicitudes, clientes, embudo, seguimientos), proyectos, cotizaciones con PDF, finanzas, mantenimiento, servicios, plantillas, usuarios con roles, actividad y configuración.

Stack: React 18 · Vite 7 · TypeScript · React Router 7 · react-hook-form + zod · Supabase (opcional) · Vercel. Sin Tailwind ni librerías de animación.

## Requisitos

- Node.js 20 o superior (probado con Node 22) y npm.

## Instalación y uso

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local con recarga automática (<http://localhost:5173>) |
| `npm run build` | Build de producción + prerender de rutas, `sitemap.xml` y `robots.txt` en `dist/` |
| `npm run preview` | Sirve `dist/` para revisarlo antes de publicar |
| `npm run check` | TypeScript + ESLint + pruebas (Vitest) |
| `npm run typecheck` / `lint` / `test` | Cada verificación por separado |
| `npm run test:sql` | Migraciones y políticas RLS sobre PostgreSQL en memoria (PGlite) |

Sin variables de entorno el sitio funciona completo: los formularios terminan en WhatsApp y `/admin` muestra «Backend no configurado».

## Variables de entorno

Ver `.env.example`. Todas las `VITE_*` son públicas (van al navegador).

| Variable | Obligatoria | Uso |
|---|---|---|
| `VITE_SITE_URL` | Recomendada | URL canónica, sitemap y Open Graph |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Para panel y registro de solicitudes | Proyecto de Supabase (clave **anon**, nunca la `service_role`) |
| `VITE_GA_MEASUREMENT_ID` | No | Google Analytics 4 |
| `VITE_GSC_VERIFICATION` | No | Meta de verificación de Search Console |

## Configurar Supabase (panel y solicitudes)

Resumen (detalle en [`docs/SUPABASE.md`](docs/SUPABASE.md)):

1. Crea un proyecto en Supabase (plan gratuito).
2. En **SQL Editor** ejecuta, en orden, `supabase/migrations/20261209000000_esquema_inicial.sql`, `supabase/migrations/20261210000000_guardar_cotizacion.sql`, `supabase/migrations/20261211000000_endurecer_seguridad.sql`, `supabase/migrations/20261216000000_roles_permisos_auditoria.sql`, `supabase/migrations/20261217000000_fase1_usuarios_dashboard.sql`, `supabase/migrations/20261218000000_fase2_crm.sql`, `supabase/migrations/20261219000000_fase3_cotizaciones.sql`, `supabase/migrations/20261220000000_fase4_facturacion.sql`, `supabase/migrations/20261221000000_fase5_proyectos.sql`, `supabase/migrations/20261222000000_fase6_portal.sql`, `supabase/migrations/20261223000000_fase7_soporte.sql`, `supabase/migrations/20261224000000_fase8_whatsapp.sql`, `supabase/migrations/20261225000000_fase9_ia.sql` y después `supabase/seed.sql`.
3. **Authentication**: desactiva el registro público de usuarios.
4. **Crear el usuario administrador**: Authentication → Users → *Add user*, y luego en SQL Editor:

   ```sql
   update public.profiles set role = 'superadmin'
   where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
   ```

5. Copia la URL del proyecto y la clave `anon` en `.env.local` y en Vercel.

## Desplegar en Vercel

El proyecto ya está preparado (`vercel.json`: framework Vite, URLs limpias, reescrituras de `/admin` y demos, cabeceras de seguridad y caché).

1. Vercel → **Add New Project** → importa el repositorio `BryanJP19/WEB_STUDIO`.
2. Framework: **Vite** (detectado). Build: `npm run build`. Output: `dist`.
3. **Settings → Environment Variables**: añade las variables de la tabla anterior (Production y Preview).
4. Despliega. Comprueba `/sitemap.xml`, `/robots.txt`, `/admin` y una demo de plantilla.
5. Opcional: dominio propio en **Settings → Domains**; después actualiza `VITE_SITE_URL` y vuelve a desplegar.

## Dónde cambiar cada cosa

| Quiero cambiar… | Archivo |
|---|---|
| Nombre, WhatsApp, correo, redes | `src/config/site.ts` |
| Precios, paquetes, mantenimiento, reglas del cotizador | `src/config/pricing.ts` |
| Servicios | `src/data/services.ts` |
| Portafolio (solo información verificada) | `src/data/projects.ts` + capturas `.webp` (1200 px y 640 px) en `public/` |
| Sectores, proceso, FAQ, testimonios, menú | `src/data/content.ts` |
| Colores y tipografía | `src/styles/tokens.css` |
| Plantillas | `src/features/templates/<id>/config.ts` |

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/01-AUDITORIA.md`](docs/01-AUDITORIA.md) | Auditoría inicial y plan |
| [`docs/02-ARQUITECTURA.md`](docs/02-ARQUITECTURA.md) | Decisiones técnicas, build, estructura de carpetas |
| [`docs/03-DISENO.md`](docs/03-DISENO.md) | Sistema de diseño (tokens, color, accesibilidad) |
| [`docs/04-COMPONENTES.md`](docs/04-COMPONENTES.md) | Biblioteca de componentes y props |
| [`docs/PLANTILLAS.md`](docs/PLANTILLAS.md) | Las 5 plantillas y cómo adaptarlas |
| [`docs/SUPABASE.md`](docs/SUPABASE.md) | Base de datos, RLS, usuario admin |
| [`docs/INTEGRACIONES.md`](docs/INTEGRACIONES.md) | WhatsApp, GA4, Search Console, n8n, correo, Calendar, Storage |
| [`docs/05-PRUEBAS.md`](docs/05-PRUEBAS.md) | Pruebas automáticas y lista manual |
| [`docs/06-PENDIENTES.md`](docs/06-PENDIENTES.md) | Pendientes y próximas versiones |
| [`docs/07-INFORME-CALIDAD.md`](docs/07-INFORME-CALIDAD.md) | Revisión de calidad: problemas, correcciones y pendientes |
| [`docs/08-AUDITORIA-PLATAFORMA.md`](docs/08-AUDITORIA-PLATAFORMA.md) | Auditoría y plan para la plataforma WEB STUDIO (CRM, ERP, facturación, portal, IA) |
| [`docs/09-FASE-1.md`](docs/09-FASE-1.md) | Fase 1: roles y permisos, usuarios, actividad, recuperación de contraseña y dashboard |
| [`docs/10-FASE-2-CRM.md`](docs/10-FASE-2-CRM.md) | Fase 2: CRM (embudo, ficha de cliente, contactos, etiquetas, seguimientos, conversión de solicitudes) |
| [`docs/11-FASE-3-COTIZACIONES.md`](docs/11-FASE-3-COTIZACIONES.md) | Fase 3: catálogo, cotizaciones con ITBIS y anticipo, autorización de descuentos, enlace para que el cliente acepte, conversión en proyecto |
| [`docs/12-FASE-4-FACTURACION.md`](docs/12-FASE-4-FACTURACION.md) | Fase 4: facturas con pagos y saldo, anulación en vez de borrado, cuentas por cobrar, gastos por categoría, exportación CSV, rol Finanzas |
| [`docs/13-FASE-5-PROYECTOS.md`](docs/13-FASE-5-PROYECTOS.md) | Fase 5: proyectos con equipo y avance, tablero de tareas, rol Desarrollador sin acceso a montos |
| [`docs/14-FASE-6-PORTAL.md`](docs/14-FASE-6-PORTAL.md) | Fase 6: portal privado del cliente en `/portal` (proyectos, cotizaciones, facturas, saldo), acceso desde la ficha del cliente |
| [`docs/15-FASE-7-SOPORTE.md`](docs/15-FASE-7-SOPORTE.md) | Fase 7: mantenimiento con facturación mensual, tickets de soporte con plazo de respuesta, solicitudes desde el portal, rol Soporte |
| [`docs/16-FASE-8-WHATSAPP.md`](docs/16-FASE-8-WHATSAPP.md) | Fase 8: WhatsApp Cloud API (webhook firmado, bandeja en el panel, respuestas dentro de la ventana de 24 h) y cómo conectar el número sin interrumpirlo |
| [`docs/17-FASE-9-IA.md`](docs/17-FASE-9-IA.md) | Fase 9: asistentes de IA (ventas en la web, soporte en el portal, panel interno) con Gemini, Centro de IA, límites y privacidad |

## Demos para prospectos

- **`/demo/crear`**: elige el tipo de negocio (clínica dental o dealer de vehículos), llena sus datos
  y te da el enlace de su demo y el mensaje de WhatsApp listo para enviar. `/demo/crear?tipo=dealer`
  abre el formulario ya en modo dealer.
- **`/demo/dental`**: demo de clínica dental que se personaliza con el enlace
  (`?nombre=…&doctor=…&ciudad=…&dir=…&tel=…&color=…`). La barra superior lleva al dueño a tu WhatsApp.
- **`/demo/dealer`**: demo de dealer de vehículos (`?nombre=…&ciudad=…&dir=…&tel=…&color=…`), con
  inventario de ejemplo filtrable, calculadora de cuota (tasa de ejemplo del 14 %), formulario de contacto
  y mapa. Todo lleva al WhatsApp del dealer; la barra superior lleva al dueño a tu WhatsApp.
- Todas están ocultas a Google (`noindex` en meta y cabecera, y `Disallow: /demo/` en `robots.txt`).
- Su JavaScript va en archivos aparte (`crear.js`, `dental/demo.js`, `dealer/demo.js`) para cumplir la CSP, que solo permite
  scripts del propio sitio. El mapa usa un iframe de Google Maps, permitido en `frame-src`.

## Seguridad

- Cabeceras: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Supabase con RLS en todas las tablas: el público solo puede **insertar** solicitudes; la gestión exige rol `admin`.
- Sin secretos en el frontend; `/admin` con `noindex` (meta y cabecera) y bloqueado en `robots.txt`.
- Formularios con validación, límites de longitud, honeypot e identificador único contra duplicados.
