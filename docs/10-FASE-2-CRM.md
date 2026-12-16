# Fase 2 · CRM

Fecha: 16 dic 2026. Continúa `09-FASE-1.md`.

## Qué se entrega

| Pieza | Dónde |
|---|---|
| Migración: campos nuevos en clientes (tipo, RNC/cédula, responsable, web, dirección) y solicitudes (responsable, motivo de descarte); tablas `contacts`, `tags`, `client_tags`, `opportunities`, `activities`; `convert_lead()`, `team_members()`; RLS del CRM por permiso; `dashboard_summary` con embudo y seguimientos | `supabase/migrations/20261218000000_fase2_crm.sql` |
| **Embudo** (`/admin/embudo`): Kanban de 6 etapas con totales, valor ponderado, mover con botones, ganar, perder (con motivo obligatorio), reabrir, buscar, «solo mías» | `pages/PipelinePage.tsx`, `components/OpportunityForm.tsx` |
| **Ficha del cliente** (`/admin/clientes/:id`): datos, RNC formateado, responsable, etiquetas, contactos (uno principal), seguimientos y actividad, oportunidades, cotizaciones, proyectos, pagos y solicitudes de origen (cada bloque solo si el rol puede verlo) | `pages/ClientDetailPage.tsx` |
| **Seguimientos** (`/admin/seguimientos`): pendientes agrupados en vencidos, hoy, próximos 7 días y más adelante; «solo los míos»; marcar hecho | `pages/FollowUpsPage.tsx` |
| **Solicitudes**: convertir en cliente con **una** llamada a la base, sin duplicar; responsable; descarte con motivo; filtros por responsable | `pages/LeadsPage.tsx` |
| **Rol comercial** entra al panel y ve solo el CRM | `auth/roles.ts` (`READY_MODULES`, `canUse`) |
| Dashboard: bloque «Embudo de ventas»; cada bloque solo para quien puede verlo | `pages/DashboardPage.tsx` |
| Tablas genéricas: ocultan Nuevo, Editar y Eliminar según permisos, y avisan si la base no guardó | `components/ResourcePage.tsx` |

## Reglas de negocio implementadas

- **Una solicitud se convierte sin duplicar**: si ya hay un cliente con el mismo teléfono (últimos 10 dígitos, sin importar guiones ni el +1) o el mismo correo, se vincula a ese cliente. Si no, se crea el cliente con su contacto principal. La solicitud queda «convertida» y enlazada. Todo ocurre en una sola transacción, y repetirlo no crea nada nuevo.
- Al convertir se puede crear una **oportunidad** en «Calificado» con el estimado mínimo del cotizador.
- **Una oportunidad perdida exige motivo** (lo impone la base). Ganar fija probabilidad 100 y fecha de cierre; perder, 0; reabrir borra cierre y motivo.
- **Un solo contacto principal por cliente**, garantizado por un índice único en la base.
- **RNC (9 dígitos) o cédula (11)**: se guardan solo los números, se muestran con guiones y no se repiten entre clientes.
- **Etiquetas** sin duplicados, aunque cambien mayúsculas y minúsculas.
- Un seguimiento **con fecha** es un recordatorio pendiente; **sin fecha** es algo que ya pasó y se guarda como hecho.
- La bitácora registra oportunidades, solicitudes y contactos.

## Permisos

| Rol | CRM | Notas |
|---|---|---|
| Superadministrador, Administrador | Todo | Sin cambios |
| Gerente comercial | Ver, crear, editar (no eliminar) | **Ya entra al panel.** Ve Dashboard (embudo y solicitudes), Solicitudes, Clientes, Embudo y Seguimientos. No ve dinero, proyectos, cotizaciones, usuarios ni actividad: esos módulos se abren en sus fases |
| Finanzas, Soporte | Ver | Aún sin acceso al panel; se habilita en sus fases |
| Desarrollador | Nada | |
| Pendiente / cliente | Nada | |

`team_members()` devuelve solo nombre e id del equipo interno (sin correos ni roles) para asignar responsables.

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` (0 avisos) · `build` | OK |
| Vitest | 70/70 (nuevas: etapas del embudo, totales ponderados, RNC, agrupación de seguimientos, `canUse`) |
| `npm run test:sql` | 75/75. Nuevas: convertir reutiliza el cliente por teléfono, crea cliente, contacto y oportunidad, y es idempotente; motivo obligatorio al perder; reabrir; el comercial no borra; un solo contacto principal; RNC; etiquetas; dueño de la actividad; dashboard; equipo sin cuentas pendientes; desarrollador y anónimo sin acceso |
| Navegador, CRM (Supabase simulado) | 42/42: embudo (mover, ganar, perder con motivo, crear), ficha (seguimiento con hora de RD, actividad pasada, marcar hecho, etiqueta nueva, contacto principal, RNC inválido), conversión en una llamada, descarte, seguimientos, rol comercial (menú, dashboard, sin eliminar, finanzas bloqueada), escritura rechazada por la base, móvil a 390 y 320 px |
| Navegador, fase 1 (regresión) | 37/37 |

## Despliegue

1. Mergear antes el PR de la fase 1 (#8).
2. Aplicar `20261218000000_fase2_crm.sql` en Supabase **antes** de desplegar este código: las pantallas nuevas usan sus tablas y funciones. Es aditiva y el código anterior sigue funcionando con ella.
3. Mergear este PR.

**Estado (16 dic 2026):** PR #8 y #9 mergeados y desplegados; migración aplicada en la base real (versión `20261216194916`, idéntica al archivo), comprobada con una transacción revertida.

## Pendiente para fases siguientes

- Arrastrar tarjetas en el embudo (hoy se mueven con botones, que funcionan con teclado y en móvil).
- Notificación de seguimientos por WhatsApp o correo (fase 8–9, con n8n).
- Abrir cotizaciones al rol comercial (fase 3, cuando sus políticas usen `has_permission`).
