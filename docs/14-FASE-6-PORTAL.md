# Fase 6 · Portal privado del cliente

Fecha: 16 dic 2026. Continúa `13-FASE-5-PROYECTOS.md`.

## Decisiones de arquitectura

1. **Una cuenta de cliente pertenece a una sola empresa.**
   - El vínculo es `profiles.client_id`, con rol `cliente`.
   - Solo quien tiene `usuarios.administrar` lo crea o lo quita (`link_client_user`, `unlink_client_user`).
   - El cliente no puede cambiarse de empresa: el perfil ya era editable solo por administradores, y además lo bloquea un trigger.
   - Al quitarle el rol `cliente`, la cuenta pierde el vínculo automáticamente.
2. **El cliente no lee tablas.**
   - Su rol no tiene permisos, así que todas las políticas RLS del panel lo dejan fuera.
   - Todo lo que ve llega por funciones `portal_*` (SECURITY DEFINER) que filtran por `my_client_id()`.
   - Esas funciones devuelven solo campos pensados para el cliente: nada de notas internas, bitácora interna, tareas, costos, márgenes, montos acordados, repositorios ni datos de otros clientes.
3. **Las cotizaciones se responden donde ya se respondían:** en la página pública por token (fase 3). El portal enlaza a ella.
4. **Mismo inicio de sesión que el panel.** Mismo `AuthProvider` y formularios con textos de cliente. Un cliente que entra en `/admin` va a `/portal`, y alguien del equipo que entra en `/portal` va al panel.

## Qué se entrega

| Pieza | Dónde |
|---|---|
| Migración: `profiles.client_id` con controles; `my_client_id()`; `link_client_user`, `unlink_client_user`, `client_portal_users`; `portal_overview`, `portal_project`, `portal_invoice` | `supabase/migrations/20261222000000_fase6_portal.sql` |
| **Portal** `/portal`: inicio de sesión y registro de clientes; aviso de «activando tu acceso» con WhatsApp; resumen con saldo pendiente, facturas vencidas, proyectos con avance, cotizaciones por responder, facturas y mantenimiento | `src/features/portal/` |
| **Proyecto**: avance, fechas, hitos visibles (cambios de estado y entregas, nunca notas), facturas del proyecto, consulta por WhatsApp | `PortalProjectPage.tsx` |
| **Factura**: total, pagado y saldo, cómo pagar, enviar comprobante por WhatsApp, pagos recibidos, documento imprimible con aviso fiscal | `PortalInvoicePage.tsx` |
| **Ficha del cliente → «Portal del cliente»**: quién tiene acceso y cuándo entró; sugerencia de la cuenta creada con el correo del cliente; vincular una cuenta pendiente; quitar acceso; invitar por WhatsApp; copiar enlace | `components/PortalAccess.tsx` |
| **Usuarios**: el rol «Cliente» ya no se asigna desde ahí (se hace desde la ficha, que vincula la empresa); texto de acceso al día | `UsersPage.tsx` |
| `/portal` fuera de buscadores (`X-Robots-Tag`, `robots.txt`, `noindex`) y reescrito a la app | `vercel.json`, `scripts/prerender.mjs` |

## Cómo se da acceso a un cliente

1. En la ficha del cliente, **«Invitar por WhatsApp»**: le llega el enlace `/portal`.
2. El cliente crea su cuenta con su correo y la confirma.
3. En la ficha aparece «*correo* creó una cuenta con el correo de este cliente» → **«Darle acceso»**. Si usó otro correo, se elige en «Vincular una cuenta pendiente».
4. El cliente pulsa «Comprobar de nuevo» (o vuelve a entrar) y ve su portal.

Solo se vinculan cuentas **pendientes o de cliente**. Nunca se convierte por error a alguien del equipo.

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` (0 avisos) · `build` | OK |
| Vitest | 92/92 |
| `npm run test:sql` | 228/228. Nuevas (29): cuenta pendiente sin portal; anónimo fuera; el comercial no da acceso; no se convierte en cliente a alguien del equipo; vínculo y listado; **el cliente no lee ninguna tabla** (clientes, proyectos, cotizaciones, facturas, movimientos, tareas, montos, configuración, solicitudes); no se cambia de empresa; el resumen solo trae lo suyo, sin borradores ni datos internos; un cliente no ve nada de otro (ni proyecto ni factura); pagos anulados excluidos; cambiar el rol quita el vínculo; quitar acceso cierra el portal |
| Navegador (Supabase simulado) | 27/27: login y registro de clientes, pendiente, equipo en `/portal`, cliente en `/admin`, resumen, proyecto, factura, **el navegador del cliente solo pide su perfil y las funciones del portal**, ficha (sugerir, dar y quitar acceso, invitar), Usuarios sin «Cliente», 390 y 320 px |
| Regresión: fase 1 (27), CRM (42), cotizaciones (35), facturación (51), proyectos (40) | OK |

## Despliegue

**Estado: aplicada en `web-studio` el 16 dic 2026** (versión `20261217005458`), igual al archivo del repo; el PR #13 ya estaba mergeado.

Prueba en producción dentro de una transacción revertida, con dos clientes y dos cuentas temporales:
- No se convierte en cliente a un administrador.
- Cada cuenta queda vinculada y aparece en el listado de su cliente.
- El cliente B lee 0 filas de `clients`, `projects` e `invoices` y no puede cambiarse de empresa.
- Su resumen trae solo su proyecto y su saldo (1 180), sin la nota interna ni el monto acordado.
- El cliente A no ve nada de B y no puede abrir su proyecto ni su factura; un usuario anónimo tampoco entra.

Avisos de Supabase: solo los esperados (funciones SECURITY DEFINER que validan permiso dentro; protección de contraseñas filtradas pendiente).

1. Aplicar `20261222000000_fase6_portal.sql` y mergear. La migración es aditiva: el código actual sigue funcionando con ella.
2. En Supabase → Authentication → URL Configuration, añadir `https://web-studio-pied-six.vercel.app/portal` a **Redirect URLs**. Sin esto, el correo de confirmación de un cliente no vuelve al portal.

## Pendiente para fases siguientes

- Solicitudes de soporte desde el portal (fase 7, con tickets).
- Documentos y entregables descargables (módulo de documentos).
- Pago en línea (cuando haya pasarela) y facturas fiscales e-CF (fase 10).
- Avisos automáticos al cliente de facturas y cambios de estado (fase 9).
