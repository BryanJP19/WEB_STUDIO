# Fase 5 · Proyectos y tareas (ERP)

Fecha: 16 dic 2026. Continúa `12-FASE-4-FACTURACION.md`.

## Decisiones de arquitectura

1. **El monto acordado sale de la tabla `projects`.**
   - Regla del proyecto: «un desarrollador no debe acceder automáticamente a información financiera».
   - Con el monto dentro de `projects`, cualquiera que viera el proyecto podía leerlo pidiéndolo a la API, aunque la pantalla lo ocultara.
   - Ahora vive en `project_financials`, que solo leen quienes ven dinero (`can_see_money()`): administración, comercial (ya ve precios en las cotizaciones), finanzas y facturación.
   - La vista `project_balances` conserva sus columnas, así que Finanzas, el dashboard y las facturas siguen igual.
2. **Equipo por proyecto (`project_members`).**
   - Con `proyectos.administrar` (administración, comercial, soporte) se ven todos los proyectos.
   - El desarrollador solo ve los proyectos en los que está.
   - Asignarle una tarea lo añade al equipo automáticamente.
   - Hay un responsable por proyecto.
3. **Tareas con flujo**: pendiente → en progreso → en revisión → bloqueada → completada.
   - Cada tarea lleva prioridad, responsable, fecha límite, horas estimadas y detalles.
   - `done` se mantiene sincronizado por compatibilidad.
   - Completar una tarea queda en la bitácora del proyecto.
4. **La bitácora la escribe también el sistema.** Cambios de estado, tareas completadas y cambios de equipo los anota la base aunque quien los hace no pueda escribir esos tipos a mano.

## Qué se entrega

| Pieza | Dónde |
|---|---|
| Migración: permiso `proyectos.administrar`; `can_see_money()`, `project_access()`; `project_members`; `project_financials` (con copia de los montos existentes) y eliminación de `projects.agreed_amount`; tareas con estado, prioridad, responsable, horas y fecha de finalización; vista `project_progress`; RPCs `create_project`, `set_project_member`, `remove_project_member`; `convert_quotation_to_project` adaptada; RLS de proyectos, tareas, bitácora, equipo y montos; dashboard con tareas | `supabase/migrations/20261221000000_fase5_proyectos.sql` |
| **Proyectos**: lista con búsqueda, estado, «solo en los que estoy», responsable, avance (con tareas vencidas), atraso y monto (solo quien ve dinero); crear con responsable y monto | `pages/ProjectsPage.tsx` |
| **Ficha del proyecto** | `pages/ProjectDetailPage.tsx` |
| · Estado y datos (repositorio, sitio) | |
| · Equipo: añadir, quitar, marcar responsable | |
| · Tareas ordenadas (vencidas y prioritarias primero), alta rápida, completar con un clic, editar en ventana | |
| · Pagos y facturas: solo con permiso | |
| · Bitácora: nota, reunión o entrega, con autor | |
| · Editar: el monto solo aparece a quien ve dinero | |
| **Tablero de tareas**: 5 columnas, filtros por responsable («Mis tareas» por defecto para el desarrollador), proyecto y prioridad; mover entre estados; crear y editar | `pages/TasksPage.tsx`, `components/TaskForm.tsx`, `lib/tasks.ts` |
| **Dashboard**: «Mis tareas» y alertas de tareas vencidas (mías y del equipo) | `DashboardPage.tsx` |
| **Rol Desarrollador** entra al panel: dashboard, proyectos y tareas. No ve clientes, cotizaciones, facturas, finanzas ni montos | `auth/roles.ts` (`canSeeMoney`) |

## Permisos

| Rol | Proyectos | Montos | Tareas | Equipo |
|---|---|---|---|---|
| Superadmin / Admin | Todos, crear, editar, eliminar | Sí | Todo | Gestiona |
| Comercial | Todos (lectura) | Sí | Lectura | — |
| Finanzas | Todos (lectura, para saldos y facturas) | Sí | — | — |
| Soporte | Todos (lectura) | No | Lectura | — |
| Desarrollador | Solo los suyos; cambia estado y datos | **No** | Crear y editar en sus proyectos; no elimina | — |

Las tareas solo se asignan a personas con rol interno.

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` (0 avisos) · `build` | OK |
| Vitest | 92/92. Nuevas: vencimiento, orden de tareas, movimiento por el tablero, avance; rol desarrollador sin dinero |
| `npm run test:sql` | 199/199. Nuevas (36): el monto ya no está en `projects` ni pidiéndolo a la API; el desarrollador ve solo sus proyectos, sin montos ni en los saldos; comercial y soporte ven todos (el comercial con montos); tareas solo en proyectos propios; asignar añade al equipo; responsable interno; completar y reabrir; compatibilidad con `done`; estados no válidos; el desarrollador no elimina tareas ni gestiona el equipo; un solo responsable; no se quita a quien tiene tareas abiertas; avance y dashboard del desarrollador |
| Navegador (Supabase simulado) | 40/40: lista y creación; ficha (dinero, tareas ordenadas, alta rápida, completar, editar tarea, equipo, bitácora, editar con monto en su tabla); desarrollador (menú, dashboard, ficha sin dinero, **el navegador nunca pide montos, movimientos, facturas ni cotizaciones**); tablero (columnas, «Mis tareas», mover, crear, sin eliminar); 390 y 320 px |
| Regresión: fase 1 (27/27), CRM (42/42), cotizaciones (35/35), facturación (51/51) | OK |

La prueba SQL fija la zona horaria de República Dominicana. Así las fechas «vencidas» se comportan igual que en producción a cualquier hora.

## Despliegue

**Estado: aplicada en `web-studio` el 16 dic 2026** (versión `20261217004126`), igual al archivo del repo. El PR #12 se mergeó unos dos minutos antes de aplicarla; desde la aplicación código y base coinciden.

Prueba en producción dentro de una transacción revertida, con un desarrollador temporal:
- `projects.agreed_amount` ya no existe; el administrador crea un proyecto con 50 000 en `project_financials`.
- El desarrollador ve 1 de 2 proyectos (el suyo), 0 montos (saldo 0 en `project_balances`) y 0 movimientos.
- No crea tareas en proyectos ajenos, no gestiona el equipo y no elimina tareas.
- Completar una tarea marca `done` y escribe la bitácora; el cambio de estado también queda registrado.
- Su dashboard muestra ingresos 0 y por cobrar 0; el avance del proyecto es 100 %.

Avisos de Supabase: sin nada nuevo que corregir. Las funciones SECURITY DEFINER nuevas validan permisos dentro, y ya no hay dos políticas de lectura en `projects`.

1. Aplicar `20261221000000_fase5_proyectos.sql` y **mergear el PR justo después**.
   - La migración copia los montos a `project_financials` y elimina `projects.agreed_amount`.
   - Entre ambos pasos, el formulario de proyectos del código anterior no podría guardar.
   - En producción hay 0 proyectos, así que no hay datos en riesgo.
2. Para que un desarrollador entre al panel: en Usuarios, asignarle el rol **Desarrollador**, y añadirlo al equipo del proyecto o asignarle una tarea.

## Pendiente para fases siguientes

- Portal del cliente con el avance de su proyecto (fase 6).
- Soporte entra al panel cuando exista su módulo de tickets (fase 7).
- Registro de horas reales, comentarios por tarea y adjuntos (módulo de documentos).
- Notificaciones de tareas asignadas o vencidas por WhatsApp o correo (fase 9).
