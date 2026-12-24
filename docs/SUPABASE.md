# Supabase: base de datos, acceso y panel

El sitio funciona **sin** Supabase (los formularios ofrecen WhatsApp y el panel muestra «Backend no configurado»). Para activar el registro de solicitudes y el panel `/admin`, sigue estos pasos. El plan gratuito de Supabase es suficiente para empezar (coste RD$0); si el proyecto pasa una semana sin actividad, Supabase lo pausa y se reactiva desde su panel.

## 1. Crear el proyecto

1. Entra en <https://supabase.com> → **New project**. Región recomendada: `us-east-1` (la más cercana a RD).
2. Guarda la contraseña de la base de datos en un gestor de contraseñas (no se usa en el frontend).

## 2. Crear el esquema

En **SQL Editor**, ejecuta en este orden:

1. `supabase/migrations/20261209000000_esquema_inicial.sql` — tablas, índices, restricciones, triggers, vistas y políticas RLS.
2. `supabase/migrations/20261210000000_guardar_cotizacion.sql` — función que guarda una cotización y sus partidas en una sola transacción (el editor de cotizaciones la necesita).
3. `supabase/migrations/20261211000000_endurecer_seguridad.sql` — ajustes del analizador de Supabase: `search_path` fijo, funciones internas no invocables desde la API, políticas más eficientes.
4. `supabase/migrations/20261216000000_roles_permisos_auditoria.sql` — roles y permisos por módulo, protección de cambios de rol y bitácora `activity_logs`. Convierte al `admin` actual en `superadmin`. Despliega antes el código que acepta ese rol.
5. `supabase/migrations/20261217000000_fase1_usuarios_dashboard.sql` — lista de usuarios para el panel, fechas de envío y aceptación de cotizaciones y resumen del dashboard.
6. `supabase/migrations/20261218000000_fase2_crm.sql` — CRM: contactos, etiquetas, oportunidades, seguimientos, conversión de solicitudes sin duplicar y permisos del CRM por rol.
7. `supabase/migrations/20261219000000_fase3_cotizaciones.sql` — catálogo con costos e ITBIS, historial de precios, cotizaciones con ITBIS, anticipo, autorización de descuentos, enlace público para que el cliente acepte y conversión en proyecto.
8. `supabase/migrations/20261220000000_fase4_facturacion.sql` — facturas (borrador, emitida, anulada) con pagos vinculados a `transactions`, saldo y vencimiento calculados, anulación de movimientos en vez de borrado, permisos de finanzas y facturación.
9. `supabase/migrations/20261221000000_fase5_proyectos.sql` — equipo por proyecto, monto acordado en `project_financials` (solo quien ve dinero), tareas con estado, prioridad, responsable y vencimiento, avance por proyecto, acceso del desarrollador solo a sus proyectos.
10. `supabase/migrations/20261222000000_fase6_portal.sql` — portal del cliente: vínculo cuenta → cliente (`profiles.client_id`), solo administradores lo cambian; funciones `portal_*` que devuelven al cliente únicamente lo suyo, sin acceso a tablas.
11. `supabase/migrations/20261223000000_fase7_soporte.sql` — contratos de mantenimiento con permisos por rol y facturación mensual sin duplicados; tickets de soporte con plazo de respuesta, notas internas y solicitudes desde el portal.
12. `supabase/migrations/20261224000000_fase8_whatsapp.sql` — bandeja de WhatsApp: conversaciones y mensajes, entrada del webhook de Meta (solo service_role), respuestas validadas por la base (permiso y ventana de 24 h), solicitudes nuevas desde WhatsApp. Necesita las Edge Functions `whatsapp-webhook` y `whatsapp-send` (ver `docs/16-FASE-8-WHATSAPP.md`).
13. `supabase/migrations/20261225000000_fase9_ia.sql` — asistentes de IA (ventas, soporte, panel) apagados por defecto, historial, herramientas, consumo y límites; solicitudes `chat_ia`. Necesita la Edge Function `ai-chat` y los secretos `GEMINI_API_KEY` y `AI_MODEL` (ver `docs/17-FASE-9-IA.md`).
12. `supabase/seed.sql` — configuración inicial, catálogo de servicios y plantillas (precios iniciales = `src/config/pricing.ts`).

Con la CLI (`supabase link` + `supabase db push`) el resultado es el mismo.

> La migración se probó sobre PostgreSQL (PGlite) simulando el esquema `auth`: re-ejecutable, RLS correcta para anónimo/usuario/admin, saldos y totales calculados.

## 3. Autenticación

1. **Authentication → Providers → Email**: activo.
2. **Authentication → Sign In / Providers → «Allow new users to sign up»: ACTIVADO**, con **«Confirm email» activado**. Cualquiera puede crear una cuenta desde `/admin` → «Solicitar acceso», pero nace con rol `viewer` (*pendiente de aprobación*): RLS no le deja ver ningún dato y el panel le muestra que espera aprobación. El administrador le asigna un rol en `/admin/usuarios`. La confirmación de correo evita cuentas con correos ajenos. Si aparecen registros basura, activa la CAPTCHA de Supabase (Attack Protection).
3. **Authentication → URL Configuration**: `Site URL` = URL de producción (p. ej. `https://web-studio-pied-six.vercel.app`) y, en **Redirect URLs**, añade `https://web-studio-pied-six.vercel.app/admin/restablecer` `https://web-studio-pied-six.vercel.app/admin` y `https://web-studio-pied-six.vercel.app/portal` (y sus equivalentes en `http://localhost:5173` para desarrollo). Sin esto, los correos de recuperación y de confirmación de cuenta no vuelven al panel ni al portal de clientes.
4. **Authentication → Password security**: activa la protección contra contraseñas filtradas.

## 4. Crear el usuario administrador

1. **Authentication → Users → Add user → Create new user** (correo + contraseña fuerte, marca «Auto Confirm User»).
2. El trigger `on_auth_user_created` le crea un perfil con rol `viewer` (pendiente de aprobación, sin acceso).
3. Promuévelo en **SQL Editor** (cambia el correo):

```sql
update public.profiles set role = 'superadmin'
where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
```

Solo un administrador puede cambiar roles (y solo un superadministrador asigna roles de administración); nadie puede cambiar su propio rol. Lo impiden RLS y el trigger `guard_profile_role`.

## 5. Variables de entorno

En **Project Settings → API** copia:

| Variable | Valor | ¿Pública? |
|---|---|---|
| `VITE_SUPABASE_URL` | Project URL | Sí |
| `VITE_SUPABASE_ANON_KEY` | clave `anon` / *publishable* | Sí: la protegen las políticas RLS |

Ponlas en `.env.local` (desarrollo) y en **Vercel → Settings → Environment Variables** (Production y Preview), y vuelve a desplegar.

**Nunca** uses la clave `service_role` / *secret* en el frontend ni en variables `VITE_`: salta RLS y da acceso total.

## Modelo de datos

| Tabla | Para qué |
|---|---|
| `profiles` | Usuario ↔ rol (`admin`, `staff`, `viewer`). |
| `clients` | Clientes y prospectos. |
| `projects` | Proyectos con estado (Prospecto → … → Entregado/Cancelado) y monto acordado. |
| `project_tasks` | Lista de tareas por proyecto. |
| `project_activities` | Bitácora; los cambios de estado se registran solos (trigger). |
| `quotations` / `quotation_items` | Cotizaciones numeradas (COT-0001…), partidas, descuento y vigencia. |
| `transactions` | Ingresos (dinero cobrado) y gastos. |
| `maintenance_contracts` | Planes mensuales por cliente. |
| `services` / `service_features` | Catálogo interno de servicios. |
| `templates` | Plantillas base. |
| `settings` | Una fila: datos del negocio, vigencia y términos por defecto, datos de pago. |
| `leads` | Solicitudes del formulario de contacto y del cotizador. |

Vistas (respetan RLS con `security_invoker`):

- `project_balances`: acordado, cobrado, gastos, **pendiente = acordado − cobrado** y ganancia por proyecto. Lo pendiente nunca se suma como ingreso.
- `quotation_totals`: subtotal, descuento y total por cotización.

Reglas de integridad: importes ≥ 0 (movimientos > 0), fechas de fin ≥ inicio, estados con `check`, no se puede borrar un cliente con proyectos o cotizaciones (`on delete restrict`), borrar un proyecto borra sus tareas y bitácora.

## Seguridad (RLS)

- Todas las tablas tienen RLS activado.
- Anónimo: **solo** `insert` en `leads` (con estado `nuevo` y sin cliente). No puede leer nada.
- Usuario autenticado sin rol admin: solo ve su propio perfil.
- Admin (`is_admin()`): acceso completo a las tablas de gestión.
- `leads.request_id` es único: un reenvío del mismo formulario no duplica registros.
- Límites de longitud en los campos de `leads` para frenar abuso; el honeypot del formulario descarta bots simples.

## Copias de seguridad

El plan gratuito no incluye backups automáticos descargables. Recomendado: exportar mensualmente con **Database → Backups** (planes de pago) o `supabase db dump` desde la CLI y guardar el archivo fuera de Supabase.
