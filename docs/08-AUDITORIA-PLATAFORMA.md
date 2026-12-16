# Fase 0 · Auditoría para la evolución a la plataforma WEB STUDIO

Fecha: 16 dic 2026 · Rama auditada: `main` (`41b35ec`) · Base de datos auditada: proyecto Supabase `web-studio` (`cvcjscbrgdjapzhmfyvz`, us-east-1)

Este documento continúa `01-AUDITORIA.md` (auditoría de la landing original, 9 dic) y `07-INFORME-CALIDAD.md`. Aquí se evalúa el repositorio **tal como está hoy** frente al objetivo: sitio público + panel ERP/CRM + portal de clientes + IA.

## 1. Resumen ejecutivo

El proyecto **ya no es una landing**: es una SPA prerenderizada (19 rutas públicas) con un panel `/admin` conectado a Supabase real, con RLS, migraciones versionadas y 28 pruebas unitarias. Es una base sólida para crecer; **no hay que reconstruir nada**.

Lo que falta para la visión del prompt es, sobre todo, **modelo de datos y permisos**: hoy existe un solo rol útil (`admin`), las finanzas se registran como movimientos sueltos (sin facturas ni pagos ligados a documentos) y no hay portal de clientes, soporte, activos digitales ni IA.

| Verificación (16 dic) | Resultado |
|---|---|
| `npm run typecheck` | 0 errores |
| `npm run lint` | 0 avisos |
| `npm test` (Vitest) | 28/28 → 30/30 con las pruebas nuevas |
| `npm run build` | OK · 19 rutas prerenderizadas + 404 + sitemap |
| `npm audit --omit=dev` | 0 vulnerabilidades |
| Supabase: migraciones aplicadas | 3 (esquema inicial, guardar cotización, endurecer seguridad) |
| Supabase: tablas | 14, todas con RLS |
| Supabase: datos reales | 1 perfil, 1 cliente, 1 cotización, 3 solicitudes, 6 servicios, 5 plantillas |
| Analizador de seguridad | 2 avisos (ver §8) |

## 2. Arquitectura actual

```
Navegador
 ├─ Sitio público (React 18 + React Router 7, prerenderizado en el build → HTML estático en Vercel)
 │    ├─ formularios (react-hook-form + zod) ──► wa.me (WhatsApp)  +  insert en leads (Supabase, clave anon)
 │    └─ cotizador: reglas en src/config/pricing.ts (cálculo en el cliente)
 └─ /admin (SPA, carga diferida, noindex)
      └─ supabase-js (Auth email+password, PostgREST) ──► PostgreSQL con RLS
                                                        └─ rpc save_quotation (transacción)
Vercel: estático + cabeceras (CSP, HSTS, X-Frame-Options), sin funciones de servidor
```

- **No existe backend propio**: toda la lógica de servidor está en PostgreSQL (RLS, triggers, vistas, una función RPC). Para IA, WhatsApp Cloud API y facturación hará falta código de servidor con secretos → **Supabase Edge Functions** (decisión en §9).
- Prerender propio (`scripts/prerender.mjs`) en lugar de Next.js: se mantiene.

## 3. Estructura de carpetas

```
src/
  components/{layout,ui,sections,business}   biblioteca de componentes (CSS por carpeta, BEM + tokens)
  config/        env.ts · site.ts · pricing.ts (precios y reglas del cotizador)
  context/       CurrencyContext (DOP + conversión con tasa del día)
  data/          contenido público (servicios, proyectos, FAQ)
  features/
    admin/       AdminApp, AdminLayout, auth/, components/ (ResourcePage CRUD genérico), lib/ (data, finance), pages/
    quote/       cotizador público (cálculo puro + pruebas)
    site/        bloques compartidos del sitio
    templates/   5 plantillas sectoriales con demo
  pages/         páginas públicas
  routes/        AppRoutes + paths
  seo/           head, schema.org
  services/      supabase (carga diferida), leads, whatsapp, analytics
  styles/        tokens.css, base.css
supabase/migrations · supabase/seed.sql · supabase/tests (nuevo)
scripts/prerender.mjs · public/demo (demos para prospectos, JS sin framework)
docs/
```

La separación es buena: lógica pura en `lib/` y `calculator.ts` con pruebas, componentes pequeños, servicios aislados. El punto débil es `ResourcePage` + `resources.tsx`: un CRUD genérico configurado por objetos, útil para tablas simples pero que **no escalará** para CRM (Kanban, conversión), facturación o proyectos; esos módulos necesitan páginas y servicios propios.

## 4. Tecnologías y dependencias

React 18.3 · Vite 7 · **TypeScript estricto** (el prompt dice «JS o TS según la arquitectura existente»: es TS y se mantiene) · React Router 7 · react-hook-form + zod · @supabase/supabase-js · lucide-react · @vercel/analytics · Plus Jakarta Sans autoalojada. Sin Tailwind, sin Bootstrap, sin librerías de animación. Dependencias mínimas y actuales.

Única dependencia añadida en esta fase: `@electric-sql/pglite` (**solo desarrollo**) para probar migraciones y RLS en local.

## 5. Estado real de los módulos

| Módulo | Estado | Notas |
|---|---|---|
| Sitio público (inicio, servicios ×6, portafolio ×3, nosotros, contacto, plantillas, legales) | **Funcional** | Prerender, SEO por página, accesibilidad revisada con axe |
| Cotizador público | **Funcional** | Cálculo en el cliente con `pricing.ts`; envía a WhatsApp y guarda en `leads` |
| Formulario de contacto | **Funcional** | Honeypot, `request_id` único contra duplicados |
| 5 plantillas sectoriales + demos `/demo/*` | **Funcional** (demos) | Formularios de demo solo generan WhatsApp, y lo indican |
| Login del panel | **Funcional** | Supabase Auth, sin recuperación de contraseña en el panel |
| Dashboard | **Parcialmente funcional** | Datos reales, sin gráficos ni filtros de fecha ni tasa de conversión |
| Solicitudes (leads) | **Funcional** | Lista y cambio de estado; convertir en cliente es manual |
| Clientes | **Funcional** (CRUD básico) | Sin contactos, empresas, etiquetas, actividades ni embudo |
| Proyectos + detalle (tareas, bitácora, saldo) | **Funcional** | Sin colaboradores, horas, entregables ni Kanban |
| Cotizaciones (editor, PDF por impresión) | **Funcional** | Guardado atómico. Estados: borrador/enviada/aceptada/rechazada/vencida. Sin ITBIS, sin «vista»/«convertida», sin aceptación del cliente, sin conversión a proyecto |
| Finanzas | **Parcialmente funcional** | Ingresos/gastos manuales, informe por mes y por proyecto. Sin facturas, CxC por documento, cuentas bancarias ni ITBIS |
| Mantenimiento | **Parcialmente funcional** | Contratos por cliente; cobros manuales, sin renovaciones ni consumo de cambios |
| Servicios / Plantillas (catálogo) | **Funcional** | Precios duplicados con `pricing.ts` (ver §8) |
| Configuración | **Funcional** | Una fila `settings` (datos del negocio, términos) |
| Roles y permisos | **Requiere corrección** | Solo `admin` tiene acceso; `staff` existe pero sin políticas → **preparado en esta fase** |
| Auditoría de cambios | **No implementado** | Solo bitácora de estados de proyecto → **preparado en esta fase** |
| Facturación / e-CF DGII | **No implementado** | |
| Portal del cliente | **No implementado** | |
| Soporte / tickets | **No implementado** | |
| Activos digitales | **No implementado** | |
| IA (Sales, Manager, Support) | **No implementado** | Jarvis es un proyecto aparte |
| WhatsApp Business Cloud API | **No implementado** | Solo enlaces `wa.me` (correcto para hoy) |
| n8n / automatizaciones | **No implementado** | Procedimiento descrito en `INTEGRACIONES.md` |
| Pruebas e2e en CI | **No implementado** | Las de Playwright se hicieron en local, no están en el repo |

## 6. Supabase

Tablas: `profiles, clients, projects, project_tasks, project_activities, quotations, quotation_items, transactions, maintenance_contracts, services, service_features, templates, settings, leads`. Vistas `project_balances` y `quotation_totals` (security_invoker). Importes `numeric(12,2)` en DOP, `check` de estados, `on delete restrict` en clientes con documentos. RLS: anónimo solo inserta `leads`; todo lo demás exige `is_admin()`.

Es un buen punto de partida y **contiene datos reales**: toda migración futura debe ser **aditiva** (nada de recrear tablas).

## 7. Funcionalidades existentes que se conservan sin cambios

Prerender y SEO, rutas públicas, CTAs a WhatsApp (+1 809 405 0662), cotizador público, selector de moneda, plantillas y demos, panel actual con todas sus pantallas, guardado atómico de cotizaciones, vistas de saldos, CSP y cabeceras.

## 8. Errores y riesgos detectados

| # | Gravedad | Riesgo | Acción |
|---|---|---|---|
| 1 | Alta (diseño) | **Doble conteo de ingresos al añadir facturación**: hoy el «cobrado» de un proyecto es la suma de `transactions` tipo ingreso. Si se crean facturas y pagos sin rediseñar esto, un cobro se registraría dos veces. | Fase 4: `payments` es la fuente de verdad del dinero cobrado; `transactions` pasa a ser el libro de movimientos generado por pagos y gastos (un pago ⇒ un movimiento, `unique(payment_id)`). |
| 2 | Alta | Un solo rol con acceso: imposible dar acceso a colaboradores sin darles todo, incluidas finanzas. | **Preparado** en esta fase (migración de roles/permisos). |
| 3 | Media | Sin auditoría de quién cambió precios, pagos o roles (regla de negocio 6, 9 y 12). | **Preparado** (`activity_logs` con triggers). |
| 4 | Media | Precios en dos sitios: `pricing.ts` (web y cotizador público) y tabla `services` (panel). Pueden divergir; la IA no debe usar ninguno de los dos sin un motor único. | Fase 3: motor de precios en la base (`price_quote()` RPC) consumido por panel e IA; el sitio público genera `pricing.ts` en el build desde la base o se valida en CI que coinciden. |
| 5 | Media | Registro público de usuarios en Supabase Auth: el informe del 9 dic lo dejó **pendiente de desactivar**. No da acceso a datos, pero permite crear cuentas. | **Decisión del propietario (16 dic): registro abierto con aprobación.** Las cuentas nuevas quedan pendientes, sin datos, hasta que un administrador les da rol. Requiere «Confirm email» activo. |
| 6 | Media | Protección de contraseñas filtradas desactivada (aviso del analizador). | Activar en Authentication → Password security. |
| 7 | Baja | `is_admin()` invocable vía `/rpc/is_admin` (aviso del analizador). Solo revela si el propio usuario es admin; las políticas RLS la necesitan. Intencionado. | Ninguna. Las nuevas `has_permission()`/`my_permissions()` siguen el mismo criterio. |
| 8 | Baja | Spam de solicitudes con la clave anon (limitado por longitudes y honeypot). | Cuando se exponga el chat de IA público: Cloudflare Turnstile + límite por IP en la Edge Function. |
| 9 | Baja | `staff` en `profiles.role` sin políticas. | Se conserva como «heredado», sin permisos. |
| 10 | Baja | El repositorio mezcla ramas de otros proyectos (`claude/optimistic-darwin-7mvgu4` = BarberFlow, `claude/exciting-allen-q02zp0` = calendario de Instagram). | Mover a sus propios repositorios cuando convenga. No se tocan. |
| 11 | Baja | `public/demo/dental/demo.js` usa `innerHTML` con una plantilla fija (el texto variable se asigna con `textContent`). Sin riesgo hoy. | Mantener la regla: nunca interpolar datos de la URL en `innerHTML`. |
| 12 | Decisión pendiente | **Paleta**: el prompt pide `#0F0F13` / `#48DDF5`; el sitio usa azul marino `#0b1120` + cian `#0ea5e9`, que el propietario pidió **restaurar** el 9 dic. | No se cambia hasta confirmación (ver §12). |
| 13 | Decisión pendiente | Nombres: el prompt lista `quotes`, `invoices`…; el esquema usa `quotations`. | Se conservan los nombres existentes (renombrar rompe el panel y los datos sin aportar nada). Las tablas nuevas usan inglés en plural, como las actuales. |

## 9. Arquitectura objetivo

```
                 ┌──────────── Vercel (estático, prerender) ────────────┐
  Visitante ───► │ Sitio público  ·  widget de chat (Sales AI)          │
  Equipo    ───► │ /admin  (permisos por módulo/acción)                 │
  Cliente   ───► │ /portal (solo sus datos)                             │
                 └───────────────┬──────────────────────────────────────┘
                                 │ supabase-js (clave anon + JWT del usuario)
                 ┌───────────────▼──────────────── Supabase ────────────────────────────┐
                 │ PostgreSQL + RLS (has_permission, propiedad por client_id)            │
                 │   dominio: crm · ventas · facturación · finanzas · erp · soporte ·    │
                 │            activos · suscripciones · ia · auditoría                   │
                 │   RPC transaccionales: save_quotation, price_quote, accept_quote,     │
                 │            register_payment, convert_lead…                            │
                 │ Edge Functions (secretos aquí, nunca en el navegador):                │
                 │   ai-chat (orquestador de agentes, proveedor intercambiable)          │
                 │   whatsapp-webhook (Meta Cloud API, verificación de firma)            │
                 │   ecf-provider (proveedor autorizado DGII)                            │
                 │ Storage: documentos de clientes (buckets privados + RLS)              │
                 │ pgvector: base de conocimiento de la IA                               │
                 └───────────────┬──────────────────────────────────────────────────────┘
                                 │ webhooks firmados / service key en n8n
                 n8n (recordatorios, reportes, avisos) · Jarvis (consume las mismas herramientas)
```

Decisiones (ADR resumidas):

1. **Backend = PostgreSQL + Edge Functions de Supabase**, no un servidor Express aparte. Motivo: el panel ya depende de RLS; las Edge Functions guardan secretos (IA, Meta, DGII) sin otra plataforma que mantener. Si una integración necesita procesos largos, se evalúa entonces.
2. **Autorización en la base**: `has_permission('modulo.accion')` en las políticas RLS y dentro de las RPC. La interfaz solo oculta lo que el usuario no puede usar.
3. **Escrituras de varias tablas = una RPC transaccional** (como `save_quotation`). Nunca varias peticiones desde el navegador para una operación financiera.
4. **Dinero**: `payments` es la verdad de lo cobrado; documentos fiscales (`electronic_invoices`) separados de los internos (`invoices` con tipo `proforma | interna | recibo`). Nada financiero se borra: se anula con estado y nota de crédito.
5. **IA**: las herramientas del modelo son funciones con nombre fijo (`buscar_cliente`, `calcular_cotizacion`…) que llaman a RPC con los permisos del agente; el modelo nunca ejecuta SQL. Proveedor detrás de una interfaz `AIProvider` (Gemini / Claude / OpenAI) configurable en `ai_agents`.
6. **Multiempresa futura**: no se añade `organization_id` todavía (una sola empresa, añade complejidad a todas las políticas). Se reserva: todas las tablas nuevas tendrán clave primaria `uuid` y relaciones que permitan añadir `organization_id` con una migración aditiva cuando se venda como SaaS.
7. **Sin Next.js, sin Tailwind, sin librería de gráficos pesada**: los gráficos del dashboard se harán con SVG propio (barras y líneas simples).

## 10. Modelo de datos objetivo (inicial)

Leyenda: ✅ existe · ➕ nueva · ✏️ ampliar.

| Dominio | Tablas |
|---|---|
| Identidad | ✏️ `profiles` · ➕ `roles` · ➕ `permissions` · ➕ `role_permissions` · ➕ `activity_logs` *(preparadas en esta fase)* |
| CRM | ✏️ `clients` (tipo persona/empresa, RNC, fuente, etiquetas) · ➕ `contacts` · ✏️ `leads` (asignado a, puntuación, motivo de pérdida) · ➕ `opportunities` (etapa, valor, probabilidad) · ➕ `activities` (llamada, mensaje, reunión, recordatorio) · ➕ `tags` + `client_tags` |
| Ventas | ✅ `services` · ➕ `products` · ➕ `price_changes` (historial) · ✏️ `quotations` (ITBIS, anticipo, estados nuevos, aceptación, token público) · ✅ `quotation_items` · ➕ `contracts` |
| Facturación | ➕ `invoices` · ➕ `invoice_items` · ➕ `payments` + `payment_allocations` · ➕ `credit_notes` / `debit_notes` · ➕ `fiscal_sequences` · ➕ `electronic_invoices` (XML, track_id, estado DGII) |
| Finanzas | ➕ `financial_accounts` · ✏️ `transactions` (cuenta, `payment_id` único, `expense_id`) · ➕ `expenses` · ➕ `budgets` |
| ERP | ✅ `projects` · ➕ `project_members` · ✅ `project_tasks` (✏️ subtareas, prioridad, responsable) · ➕ `task_comments` · ➕ `time_entries` · ✅ `project_activities` · ➕ `suppliers` + `purchases` |
| Portal | ➕ `client_users` (usuario ↔ cliente) · ➕ `client_approvals` · ➕ `client_documents` (Storage) |
| Suscripciones | ✏️ `maintenance_contracts` → se mantiene como suscripción · ➕ `maintenance_plans` (configurable) · ➕ `renewals` · ➕ `change_requests` (cambios consumidos) |
| Soporte | ➕ `tickets` · ➕ `ticket_messages` · ➕ `kb_articles` |
| Activos | ➕ `digital_assets` (tipo: dominio, hosting, ssl, correo, licencia, repositorio) con proveedor, costo y vencimiento; credenciales **nunca** en la tabla (referencia a Supabase Vault) |
| IA | ➕ `ai_agents` · ➕ `ai_conversations` · ➕ `ai_messages` · ➕ `ai_knowledge` (+ embedding pgvector) · ➕ `ai_tool_logs` · ➕ `ai_usage` · ➕ `ai_human_handoffs` |
| Automatización | ➕ `automations` · ➕ `notifications` · ➕ `outbox_events` (idempotencia para n8n) |

`activity_logs` cubre la auditoría; `project_activities` sigue siendo la bitácora visible del proyecto.

## 11. Plan de implementación priorizado

Se mantiene el orden del prompt con dos ajustes justificados:

| Fase | Entrega | Criterio de aceptación verificable |
|---|---|---|
| **0** | Esta auditoría | Documento en `docs/` y pruebas en verde ✅ |
| **1** | Roles/permisos/auditoría (**aplicada el 16 dic**; resto en `09-FASE-1.md`) · gestión de usuarios en el panel · menú según permisos · recuperación de contraseña · dashboard con filtros de fecha, gráficos y conversión | `npm run test:sql` cubre cada rol; un desarrollador no ve finanzas; cada cambio de precio/pago/rol aparece en la bitácora |
| **2** | CRM: contactos, oportunidades (Kanban), actividades, etiquetas, conversión lead → cliente (RPC) | Convertir un lead no duplica cliente (prueba SQL); filtros y búsqueda |
| **3** | Motor de precios único (RPC) + catálogo + cotizaciones con ITBIS, anticipo, aprobación de descuentos, enlace de aceptación del cliente, conversión a proyecto | El cotizador público, el panel y la IA dan el mismo total para la misma entrada |
| **4** | Facturación interna + pagos + finanzas por documento | Registrar un pago crea exactamente un movimiento; anular no borra |
| **5** | ERP: miembros, tareas Kanban, comentarios, horas, proveedores y compras | |
| **6** | Portal del cliente | Prueba RLS: cliente A no ve nada de B |
| **7** | Suscripciones, soporte, activos digitales con alertas | |
| **8** | **WhatsApp Cloud API antes que la IA** *(ajuste)* | La IA de ventas necesita el canal; se prueba primero el webhook con respuestas humanas desde el panel |
| **9** | Web Studio AI: Sales (web + WhatsApp), Manager, Support; centro de control | Las herramientas devuelven datos reales; preguntas sin datos ⇒ «no tengo ese dato» |
| **10** | e-CF vía proveedor autorizado DGII (investigar requisitos vigentes antes de empezar) | Ningún texto afirma validez fiscal sin certificación |
| **11** | Jarvis, analítica avanzada, preparación SaaS (`organization_id`) | |

Ajuste 2: **n8n** se incorpora de forma incremental desde la fase 2 (aviso de lead nuevo), en lugar de esperar a la fase 9; las operaciones críticas nunca dependen de él.

## 12. Archivos de esta fase y de la siguiente

Creados en la Fase 0 / preparación de la Fase 1:

| Archivo | Qué es |
|---|---|
| `docs/08-AUDITORIA-PLATAFORMA.md` | Este documento |
| `supabase/migrations/20261216000000_roles_permisos_auditoria.sql` | Roles (7 + 2 heredados), permisos módulo×acción, matriz inicial, `has_permission`, `my_permissions`, `is_superadmin`, protección de cambios de rol, `activity_logs` con triggers. **Aplicada en la base real el 16 dic 2026** (versión `20261216181129`), después de desplegar el PR #7. |
| `supabase/tests/rls.test.mjs` | 30 comprobaciones sobre PGlite: idempotencia, roles, escalada de privilegios, bitácora, anónimo, flujo de cotizaciones existente |
| `src/features/admin/auth/roles.ts` (+ prueba) | Quién entra al panel (`superadmin`, `admin`) |
| `src/features/admin/AdminApp.tsx`, `auth/AuthProvider.tsx` | Aceptan `superadmin` (imprescindible: la migración convierte al admin actual en superadmin) |
| `package.json` | `test:sql`; `check` lo incluye; `@electric-sql/pglite` en devDependencies |

Previstos para la Fase 1 (siguiente entrega): `features/admin/auth/usePermissions.ts`, `pages/UsersPage.tsx`, `pages/ActivityLogPage.tsx`, `components/Can.tsx`, menú filtrado en `AdminLayout.tsx`, recuperación de contraseña en `LoginPage.tsx`, `components/charts/` (SVG), ampliación de `DashboardPage.tsx`, y una migración por módulo que cambie `is_admin()` por `has_permission()` en sus políticas.

### Cómo aplicar la migración (cuando se apruebe)

1. Desplegar primero el código de esta rama (acepta `superadmin` y `admin`, así que funciona antes y después de la migración).
2. Aplicar `20261216000000_roles_permisos_auditoria.sql` (SQL Editor o `supabase db push`). Es idempotente.
3. Comprobar: `select role from profiles;` → el administrador actual aparece como `superadmin`.
4. Nota: volver a ejecutar la migración restablece la matriz de permisos a la del archivo (es la fuente de verdad). Los ajustes de permisos se hacen con una migración nueva, no a mano.
