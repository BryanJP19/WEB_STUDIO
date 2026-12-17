# Fase 7 · Mantenimiento, suscripciones y soporte

Fecha: 16 dic 2026. Continúa `14-FASE-6-PORTAL.md`.

## Decisiones de arquitectura

1. **Una factura por contrato y mes, garantizada por la base.**
   - `invoices` gana `maintenance_contract_id` y `billing_period` (primer día del mes), con índice único mientras la factura no esté anulada.
   - «Facturar el mes» (`bill_maintenance`) crea solo las que faltan. Repetirlo no duplica, y una anulada se puede volver a facturar.
   - Las facturas siguen todas las reglas de la fase 4: borrador, emitir, pagos y anulación.
2. **Plazo de respuesta calculado por la base.**
   - `sla_due_at` = apertura + 4 h (urgente), 1 día (alta), 3 días (media) o 5 días (baja), y se recalcula si cambia la prioridad.
   - Mientras el ticket espera al cliente, el plazo se muestra en pausa.
3. **Notas internas que el cliente nunca ve.**
   - Los mensajes no se editan ni se borran.
   - El equipo siempre escribe como sí mismo, nunca «como cliente».
   - La primera respuesta al cliente queda registrada; una nota interna no cuenta como respuesta.
4. **El cliente sigue sin leer tablas.**
   - Abre, lee y responde sus solicitudes con `portal_create_ticket`, `portal_ticket` y `portal_reply_ticket`.
   - Si el cliente escribe en un ticket resuelto o en espera, el ticket se reabre.
   - Tiene un límite de 10 solicitudes abiertas a la vez, como freno contra envíos masivos.

## Qué se entrega

| Pieza | Dónde |
|---|---|
| Migración: RLS de contratos por `suscripciones.*`; factura mensual (`bill_maintenance`, tipo `mantenimiento`, índice único); `support_tickets` y `support_messages` con reglas, plazo y bitácora; funciones del portal; `portal_overview` con las solicitudes; dashboard con tickets y mantenimiento por facturar | `supabase/migrations/20261223000000_fase7_soporte.sql` |
| **Soporte** (bandeja): abiertos por defecto, ordenados por urgencia del plazo (vencidos primero); plazo y «sin responder»; filtros por estado y responsable; crear ticket para lo que llega por WhatsApp, correo o teléfono | `pages/SupportPage.tsx`, `lib/tickets.ts` |
| **Ticket**: conversación con notas internas marcadas; responder (por defecto queda «esperando al cliente»); estado, prioridad y responsable; primera respuesta; WhatsApp al cliente | `pages/TicketPage.tsx` |
| **Mantenimiento**: contratos, ingreso recurrente (MRR), por facturar del mes con enlace a cada factura, «Facturar el mes» (en borrador o emitidas), crear y editar contratos | `pages/MaintenancePage.tsx` |
| **Portal**: sección «Soporte» con sus solicitudes, «Nueva solicitud» (asunto, tipo, proyecto, detalles) y conversación con el equipo | `features/portal/PortalTicketPage.tsx` |
| **Ficha del cliente**: sus tickets | `ClientDetailPage.tsx` |
| **Dashboard**: tickets abiertos (y los míos), alerta de plazo vencido, alerta de contratos por facturar | `DashboardPage.tsx` |
| **Rol Soporte** entra al panel: dashboard, soporte, mantenimiento (lectura), clientes, proyectos y tareas (lectura). No ve cotizaciones, facturas ni finanzas | `auth/roles.ts` |

## Permisos

| Rol | Tickets | Contratos | Facturar mantenimiento |
|---|---|---|---|
| Superadmin / Admin | Todo | Todo | Sí |
| Soporte | Ver, crear, responder, asignar | Lectura | No |
| Desarrollador | Ver y responder | — | No |
| Finanzas | — | Ver, crear, editar | Sí (y emitir) |
| Comercial | — | Lectura | No |
| Cliente (portal) | Solo los suyos, sin notas internas | Ve su plan | — |

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` (0 avisos) · `build` | OK |
| Vitest | 96/96. Nuevas: estado del plazo (vencido, último cuarto, en pausa), textos y orden de la bandeja; rol soporte |
| `npm run test:sql` | 264/264. Nuevas (36): permisos de contratos; facturar el mes (el pausado no, 2 500 + ITBIS = 2 950, enlazada al proyecto); repetir no duplica, ni a mano; anulada se refactura; emitir el mes siguiente; no más allá; plazo de 3 días y de 4 h al subir a urgente; responsable interno; proyecto del mismo cliente; nota interna no es primera respuesta; el equipo no escribe como cliente ni como otro; mensajes inmutables; quién ve tickets; solicitud desde el portal (canal, prioridad por error, contrato); validaciones; sin notas internas para el cliente; responder reabre; no ve ni responde tickets ajenos; cerrado no se responde; sin acceso a tablas; límite de 10 abiertas; dashboard de soporte sin dinero |
| Navegador (Supabase simulado) | 29/29: rol soporte (menú, dashboard), bandeja (orden, plazo, stats, crear), ticket (conversación, responder, nota interna, prioridad, WhatsApp), mantenimiento (MRR, por facturar, facturar y emitir), portal (lista, nueva solicitud, conversación, responder, sin tablas), 320 px |
| Regresión: portal (27), fase 1 (27), CRM (42), cotizaciones (35), facturación (51), proyectos (40) | OK |

## Despliegue

1. Aplicar `20261223000000_fase7_soporte.sql` y mergear. La migración es aditiva: el código actual sigue funcionando con ella.
2. Al principio de cada mes: Mantenimiento → «Facturar el mes». El dashboard avisa si quedan contratos por facturar.

## Estado: aplicada en producción (16-dic-2026)

Migración `fase7_soporte` (versión `20261217022739`) aplicada en el proyecto Supabase `web-studio`; el contenido guardado coincide con el archivo del repo (md5 sin comentarios ni espacios).

Prueba en producción dentro de una transacción revertida (no quedó ningún dato):

| Comprobación | Resultado |
|---|---|
| Facturar el mes: primera vez / segunda vez | 1 factura / 0 (no duplica) |
| Facturar más allá del mes siguiente | Bloqueado |
| Solicitud del portal tipo «error» | Prioridad alta, plazo 24 h, canal portal, contrato enlazado |
| Nota interna como primera respuesta | No cuenta; la respuesta pública sí |
| Cliente A ve su solicitud | 2 mensajes, sin la nota interna |
| Cliente A responde estando «esperando cliente» | Vuelve a «abierto» |
| Cliente B: abrir, responder o leer tablas de la solicitud de A | Bloqueado (0 filas) |
| Borrar mensajes, incluso admin | Bloqueado |
| Visitante sin sesión | Sin acceso |

Avisos de Supabase: solo los esperados (funciones `portal_*` que validan dentro, protección de contraseñas filtradas desactivada, índices aún sin uso).

## Pendiente para fases siguientes

- Avisos automáticos (al cliente cuando le responden; al equipo cuando entra un ticket) por WhatsApp o correo (fase 9).
- Adjuntos en los tickets (módulo de documentos).
- Facturación mensual automática programada (n8n, fase 9).
