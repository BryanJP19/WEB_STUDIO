# Fase 1 · Usuarios, permisos, actividad y dashboard

Fecha: 16 dic 2026. Continúa `08-AUDITORIA-PLATAFORMA.md`.

## Qué se entrega

| Pieza | Dónde | Estado |
|---|---|---|
| Roles, permisos módulo × acción, protección de cambios de rol y registro de actividad | `supabase/migrations/20261216000000_roles_permisos_auditoria.sql` | Aplicada en la base real (16 dic) |
| Lista de usuarios con correo (`admin_list_users`), fechas `sent_at`/`accepted_at` en cotizaciones, `dashboard_summary(desde, hasta)` y políticas de `role_permissions` separadas por acción | `supabase/migrations/20261217000000_fase1_usuarios_dashboard.sql` | Aplicada en la base real (16 dic, versión `20261216191525`) |
| Permisos cargados al iniciar sesión (`my_permissions`) y `can('modulo.accion')` | `features/admin/auth/AuthProvider.tsx`, `auth/roles.ts` | ✅ |
| Menú y rutas según permisos | `AdminLayout.tsx`, `AdminApp.tsx`, `auth/RequirePermission.tsx` | ✅ |
| Pantalla **Usuarios** (`/admin/usuarios`): roles con confirmación | `pages/UsersPage.tsx` | ✅ |
| Pantalla **Actividad** (`/admin/actividad`): filtros por sección y fechas, paginada, cambios «antes → después» | `pages/ActivityLogPage.tsx`, `lib/activity.ts` | ✅ |
| **Recuperar contraseña** desde el login y pantalla para fijar la nueva (`/admin/restablecer`) | `auth/LoginPage.tsx`, `auth/ResetPasswordPage.tsx` | ✅ (necesita la URL de redirección, ver abajo) |
| **Dashboard**: período (este mes, mes anterior, 90 días, año, personalizado; queda en la URL), 12 indicadores reales, alertas, accesos rápidos, gráfico de ingresos y gastos con tabla, actividad reciente | `pages/DashboardPage.tsx`, `components/BarChart.tsx`, `lib/periods.ts`, `lib/chart.ts` | ✅ |

## Decisiones

- **Los indicadores se calculan en la base** (`dashboard_summary`), no en el navegador: una sola petición y la misma cifra que verán la IA y los reportes. Es `SECURITY INVOKER`, así que respeta RLS.
- **Hora de República Dominicana** en el resumen (`set timezone = 'America/Santo_Domingo'`): un cliente creado a las 9 p. m. cuenta para ese día, no para el siguiente en UTC.
- **«Ventas» = cotizaciones aceptadas en el período** (por `accepted_at`). Si se revierte la aceptación, deja de contar. Las cotizaciones aceptadas antes de esta fase toman como fecha su última modificación (no había otra).
- **Tasa de conversión** = aceptadas ÷ enviadas en el período; muestra «—» si no se envió ninguna (no un engañoso 0 %).
- **No se muestran tickets pendientes** ni otros indicadores de módulos que aún no existen (soporte llega en la fase 7). Nada de números inventados.
- **Crear usuarios** sigue haciéndose en Supabase: exige la clave secreta, que no puede estar en el navegador. Se hará desde el panel con una Edge Function cuando se construya el portal de clientes (fase 6).
- **Solo superadmin y admin entran al panel** todavía. Los demás roles ya existen con sus permisos, pero sus tablas siguen protegidas solo para administradores; cada módulo se abrirá a su rol cuando sus políticas pasen a `has_permission()`.
- **Gráfico sin librerías** (HTML + CSS). Colores `#0284c7` (ingresos) y `#ea580c` (gastos), validados para daltonismo y contraste sobre el fondo del panel.

## Verificación

| Prueba | Resultado |
|---|---|
| `npm run typecheck` · `lint` · `build` | OK |
| Vitest | 60/60 (nuevas: periodos, escala del gráfico, actividad, reglas de cambio de rol) |
| `npm run test:sql` (PGlite, RLS real) | 43/43 (nuevas: lista de usuarios por permiso, fechas de cotización, resumen del dashboard, rango inválido, rol sin permiso) |
| Recorrido en navegador (Chrome, Supabase simulado) | 34/34: indicadores y conversión, tooltip y tabla del gráfico, cambio de período, error de rango, cambio de rol con confirmación, actividad, menú y rutas sin permiso, viewer bloqueado, recuperación de contraseña de punta a punta, enlace caducado, sin desbordes a 390 y 320 px, sin errores de consola |

## Acciones del propietario en Supabase (Authentication)

1. **URL Configuration → Redirect URLs**: añadir `https://web-studio-pied-six.vercel.app/admin/restablecer`. Sin esto el correo de recuperación no vuelve al panel.
2. **Sign In / Providers**: desactivar el registro público de usuarios.
3. **Password security**: activar la protección contra contraseñas filtradas.

## Despliegue

La migración `20261217000000` es aditiva y compatible con el código anterior: **se aplica antes** de desplegar el código de esta fase (el dashboard nuevo la necesita).

**Aplicada el 16 dic 2026.** Comprobado en la base real (transacción revertida): el superadmin lista usuarios y obtiene el resumen del mes y del año; un rango invertido se rechaza; el visitante anónimo no puede llamar a `admin_list_users` ni a `dashboard_summary`; `role_permissions` tiene una política por acción y desapareció el aviso de rendimiento.

## Siguiente: Fase 2 (CRM)

Contactos y empresas, oportunidades en Kanban, actividades y recordatorios, etiquetas, conversión lead → cliente en **una** función transaccional (hoy son dos peticiones separadas en `LeadsPage`), y las primeras políticas con `has_permission('crm.*')` para habilitar al rol comercial.
