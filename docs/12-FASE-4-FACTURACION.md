# Fase 4 · Facturación y finanzas

Fecha: 16 dic 2026. Continúa `11-FASE-3-COTIZACIONES.md`.

## Decisiones de arquitectura

1. **`transactions` sigue siendo la única fuente del dinero.**
   - Un pago de factura es un ingreso con `invoice_id`. No hay tabla de pagos aparte, así nada se cuenta dos veces.
   - Ingresos, dashboard, saldos de proyecto y saldo de factura salen de la misma tabla.
2. **El estado de pago no se guarda: se calcula.**
   - La vista `invoice_summary` deriva pendiente, parcial, pagada o vencida de los pagos y del vencimiento, con la fecha de hoy en hora de República Dominicana.
   - La factura solo guarda borrador, emitida o anulada.
3. **Nada financiero se borra.**
   - Movimientos y facturas emitidas se **anulan** con motivo, fecha y autor.
   - El borrado está bloqueado por permisos y por un trigger, también desde la API.
   - Lo anulado se conserva y deja de contar en todos los totales.
4. **Una factura emitida no se modifica.** Solo cambian sus notas. Para corregirla se anula y se crea otra.
5. **Sin valor fiscal.**
   - Las facturas son documentos internos y lo dicen en el pie: sin NCF ni e-CF.
   - La facturación electrónica DGII es la fase 10; ahí se añadirán secuencias NCF y envío.

## Qué se entrega

| Pieza | Dónde |
|---|---|
| Migración: facturas y partidas; vista `invoice_summary` (totales con la misma fórmula que las cotizaciones, cobrado, saldo, estado y días de atraso); movimientos con anulación, proveedor, autor y vínculo con factura; reglas en triggers; RPCs; RLS por permiso de finanzas y facturación; `project_balances` y dashboard sin anulados | `supabase/migrations/20261220000000_fase4_facturacion.sql` |
| **Facturas**: lista con búsqueda, filtros (estado por URL, cliente, fechas) y totales de lo emitido (facturado, cobrado, por cobrar, vencido) | `pages/InvoicesPage.tsx` |
| **Editor**: borrador editable (partidas, ITBIS, descuento, proyecto, vencimiento), emisión con confirmación, eliminar borrador | `pages/InvoiceEditorPage.tsx` |
| **Emitida**: pagos (con saldo, sin pasar del saldo, «Saldo completo», referencia), anular pago o factura con motivo, recordatorio por WhatsApp con saldo y datos de pago | `pages/InvoiceEditorPage.tsx` |
| **PDF** con sello «Borrador» o «Anulada», pagado y saldo, RNC del cliente y aviso fiscal | `components/InvoiceDocument.tsx`, `pages/InvoicePrintPage.tsx` |
| **Facturar una cotización aceptada**: anticipo (el % de anticipo), total (sus mismas partidas) o saldo pendiente | `QuotationEditorPage.tsx` + `create_invoice_from_quotation()` |
| **Finanzas**: sin botón de borrar (anular con motivo); «Mostrar anulados»; pestañas Por cobrar (antigüedad 0, 1–30, 31–60, 61–90, +90 días), Gastos por categoría, Por mes y Por proyecto (con lo facturado); proveedor en gastos; **exportar CSV** (`finanzas.exportar`) | `pages/FinancePage.tsx`, `lib/csv.ts`, `lib/invoices.ts` |
| **Ficha de cliente y de proyecto**: sus facturas con estado; los pagos anulados no suman | `ClientDetailPage.tsx`, `ProjectDetailPage.tsx` |
| **Dashboard**: facturado del período, facturas por cobrar (y pendiente en proyectos), alerta de facturas vencidas que abre la lista filtrada | `DashboardPage.tsx` |
| **Configuración**: plazo de pago de facturas y términos de facturas | `SettingsPage.tsx` |
| **Rol Finanzas** entra al panel: dashboard, clientes (lectura), cotizaciones (lectura), facturas y finanzas. No ve proyectos (módulo aún no migrado), usuarios ni configuración | `auth/roles.ts` |

## Reglas de negocio (en la base, no solo en la interfaz)

- **Pagos**:
  - Solo a facturas **emitidas**, y nunca por encima del saldo.
  - Se bloquea la factura al registrar, así que dos pagos simultáneos no pueden superarlo juntos.
  - Editar un pago para subirlo también se valida.
  - El pago toma el cliente y el proyecto de la factura.
- **Un gasto no se vincula a una factura.**
- **Anular una factura** exige `facturacion.aprobar`, un motivo y que no tenga pagos activos (se anulan primero).
- **Emitir**:
  - Exige partidas y total mayor que 0.
  - Guarda la fecha y el autor.
  - Si la factura viene de una cotización, no se puede facturar más que el total de la cotización (5 centavos de tolerancia por redondeo).
- **Anticipo y saldo** reparten la base gravada y la exenta en la misma proporción, así el ITBIS cuadra con la cotización.
  - «Total» y «Anticipo» solo si la cotización aún no tiene facturas.
  - «Saldo» factura lo que falta.
  - Se crean como borrador para revisarlas antes de emitir.
- **Un movimiento anulado** no se modifica ni se «des-anula».
- **Bitácora**: facturas y movimientos quedan en `activity_logs` (quién, qué y cuándo).

## Permisos

| Rol | Facturas | Movimientos |
|---|---|---|
| Superadmin / Admin | Todo, incluido eliminar borradores y anular | Todo menos borrar (nadie borra) |
| Finanzas | Ver, crear, editar, emitir y anular; no elimina borradores | Ver, crear, editar, anular, exportar |
| Comercial, Desarrollador, Soporte | Sin acceso | Sin acceso |

Quien solo tenga permisos de facturación puede registrar pagos de facturas, pero no otros movimientos.

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` (0 avisos) · `build` | OK |
| Vitest | 87/87. Nuevas: estado de pago (misma regla que la vista), tramos de antigüedad, gastos por categoría, CSV (BOM, «;», decimales con coma, fórmulas neutralizadas), rol finanzas |
| `npm run test:sql` | 163/163. Nuevas (48): permisos por rol; anticipo 8 400 = 5 000 gravado + 900 ITBIS + 2 500 exento; emitir; emitida inmutable salvo notas; no se elimina; pago parcial, pago de más rechazado, pagada; anular pago con motivo, autor y efecto en saldo; anulado inmutable; nada se borra ni desde SQL; resto; no facturar de más; anular factura sin pagos; vencida con días; saldos de proyecto y dashboard sin anulados |
| Navegador (Supabase simulado) | 51/51: lista y totales, filtro por URL, crear, borrador (totales, guardar, emitir), emitida (pagos, saldo, WhatsApp, anular pago y factura), anulada, PDF, Finanzas (anulados fuera de totales, sin borrar, CSV, por cobrar, gastos), facturar desde cotización, rol finanzas y móvil a 390 y 320 px |
| Regresión: fase 1 (27/27), CRM (42/42), cotizaciones (35/35) | OK |

## Despliegue

**Estado: aplicada en `web-studio` el 16 dic 2026** (versión `20261216234105`), igual al archivo del repo.

Prueba en producción dentro de una transacción revertida:
- El anticipo del 50 % de 15 000 (10 000 gravado + 5 000 exento) da 8 400.
- No se factura «total» si ya hay facturas.
- Una factura emitida no se edita.
- Un pago de 3 000 deja la factura «parcial» con saldo 5 400; un pago de más se rechaza.
- No se anula una factura con pagos, y los movimientos no se borran.
- Al anular el pago, lo pagado vuelve a 0 y la factura ya se puede anular.
- Tras anular, el saldo de la cotización (16 800) se puede volver a facturar.
- El dashboard responde y un usuario anónimo no accede.

Avisos de Supabase después de aplicarla:
- `issue_invoice` es SECURITY DEFINER a propósito (valida el permiso dentro).
- Los índices nuevos aún no se usan porque no hay facturas.
- `projects` tiene dos políticas de lectura (`admin_all` y la de finanzas); se unifican en la fase 5, cuando se reescriban los permisos de proyectos.

1. Aplicar `20261220000000_fase4_facturacion.sql` en Supabase **antes** de mergear.
   - Es aditiva: el código actual sigue funcionando con ella.
   - Solo cambia que Finanzas ya no borra movimientos.
2. Mergear este PR.
3. En Configuración, revisar el plazo de pago de facturas y, si quieres, sus términos.

## Pendiente para fases siguientes

- Facturas recurrentes de mantenimiento (fase 7, suscripciones).
- Envío automático de facturas y recordatorios por correo o WhatsApp (fase 9, n8n y WhatsApp Cloud API).
- Comprobantes fiscales NCF y e-CF ante la DGII (fase 10).
- Adjuntar comprobantes de gastos (módulo de documentos).
