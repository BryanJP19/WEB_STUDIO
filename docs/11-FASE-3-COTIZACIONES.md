# Fase 3 · Catálogo y cotizaciones

Fecha: 16 dic 2026. Continúa `10-FASE-2-CRM.md`.

## Qué se entrega

| Pieza | Dónde |
|---|---|
| Migración: ITBIS, anticipo y descuento máximo en Configuración; catálogo con tipo, unidad, costo interno e ITBIS; historial de precios; cotizaciones con 8 estados, ITBIS, anticipo, plazo, enlace público, respuesta del cliente, autorización de descuento, oportunidad y conversión; totales con ITBIS, costo, margen y anticipo; RLS por permiso | `supabase/migrations/20261219000000_fase3_cotizaciones.sql` |
| **Editor**: catálogo agrupado por tipo, partidas con unidad, costo (solo quien aprueba o ve finanzas) e ITBIS por partida; totales en vivo con la misma fórmula que la base; descuento con aviso y autorización; oportunidad vinculada; tiempo estimado; bloqueo de aceptadas; duplicar; convertir en proyecto | `pages/QuotationEditorPage.tsx`, `lib/quoteMath.ts` |
| **Enlace para el cliente**: copiar, enviar por WhatsApp o correo; se ve cuándo la abrió y qué respondió | `pages/QuotationEditorPage.tsx` |
| **Página pública** `/cotizacion/:token`: el cliente ve la cotización sin cuenta, la imprime y la acepta (nombre y confirmación de términos) o la rechaza. `noindex`, fuera del sitemap y sin enviar el enlace como Referer | `src/pages/quote/PublicQuotePage.tsx` |
| **PDF** con ITBIS, partidas exentas, anticipo, resto, plazo y RNC del cliente | `components/QuoteDocument.tsx` (compartido con la página pública) |
| **Cotización desde una solicitud del cotizador web**: con las mismas partidas e importes que vio el visitante | `pages/LeadsPage.tsx` + `create_quotation_from_lead()` |
| **Catálogo** (antes «Servicios») e **historial de precios** con fecha y autor | `pages/resources.tsx`, `pages/PriceHistoryModal.tsx` |
| **Configuración**: ITBIS, anticipo y descuento máximo por defecto | `pages/SettingsPage.tsx` |
| **Rol comercial**: ve, crea y edita cotizaciones; no ve costos ni márgenes, no autoriza descuentos y no convierte en proyecto | `auth/roles.ts` (`READY_MODULES`) |

## Reglas de negocio

- **Totales** (base y editor usan la misma fórmula, probada en ambos lados):
  - subtotal − descuento + ITBIS.
  - El descuento se reparte entre partidas gravadas y exentas.
  - El ITBIS se calcula sobre la base gravada ya descontada.
  - Anticipo = total × porcentaje de anticipo.
  - Redondeo a centavos igual que PostgreSQL.
- **Las cotizaciones antiguas conservan ITBIS 0 %**: no cambia el total de nada ya emitido. Las nuevas toman el ITBIS de Configuración (18 % por defecto).
- **Descuentos autorizados**:
  - Por encima del máximo (10 % por defecto), la cotización no puede pasar a «Enviada» ni «Aceptada» sin autorización. Se guarda como «Pendiente de revisión».
  - Autoriza solo quien tiene `cotizaciones.aprobar`, y queda registrado quién y cuándo.
  - **Subir el descuento después anula la autorización.**
- **Una cotización aceptada o convertida no se modifica**: se duplica.
- **«Vista»** la pone el sistema cuando el cliente abre el enlace; **«Convertida»**, la conversión a proyecto.
- **Al aceptarse** (desde el enlace o al convertirla), la oportunidad vinculada pasa a «Ganada».
- **Una cotización vencida no se puede aceptar.** El cliente ve que venció y puede pedir otra por WhatsApp.
- **Convertir en proyecto** crea el proyecto con el total como monto acordado y estado «pendiente de anticipo», o actualiza el proyecto que ya estaba vinculado. Repetirlo no crea otro.
- **Cada cambio de precio o costo del catálogo** queda en `price_changes`.
- Por ahora, «Enviar por correo» abre tu programa de correo con el texto listo. El envío automático llega con las integraciones (n8n o Edge Function).

## Seguridad del enlace público

- El token es un UUID aleatorio, único por cotización. Quien lo tiene puede ver **esa** cotización y responderla una vez; nada más.
- Las funciones `get_public_quotation` y `respond_public_quotation` son las únicas puertas. No devuelven costos, márgenes ni datos de otras cotizaciones, y no responden a borradores ni a cotizaciones pendientes de revisión.
- El visitante anónimo sigue sin poder leer las tablas.
- Duplicar una cotización genera un enlace nuevo.

## Motor de precios

- El cotizador web (`src/features/quote/calculator.ts`) sigue siendo el motor de los presupuestos de la web.
- La cotización creada desde una solicitud usa **exactamente** sus partidas (`payload.lines`): no se recalcula ni se inventa ningún precio.
- Las cotizaciones del panel usan el catálogo de la base.
- Pendiente para la fase de IA:
  - Publicar el motor como función del servidor (Edge Function), para que la IA cotice con las mismas reglas.
  - Sincronizar los precios de la web con el catálogo (hoy son dos fuentes, documentado desde la fase 0).

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` (0 avisos) · `build` | OK |
| Vitest | 77/77. Nuevas: fórmula de totales, con descuento repartido, redondeo, total no negativo y margen; regla de autorización; `canUse` con cotizaciones |
| `npm run test:sql` | 114/114. Nuevas: vista SQL = fórmula TS; regla de descuento (bloqueo, pendiente de revisión, el comercial no autoriza, el administrador sí, subir el descuento anula la autorización); descuento mayor que el subtotal; estados del sistema; el comercial no borra; enlace público (borrador invisible, sin costos, marca «vista», token falso, anónimo sin tablas, nombre obligatorio, aceptar gana la oportunidad, no se responde dos veces, vencida no se acepta); aceptada bloqueada; convertir (permisos, monto, idempotente, sigue contando como aceptada); duplicar con otro enlace; desde el cotizador con las mismas partidas; catálogo e historial de precios; configuración legible pero no editable por el comercial |
| Navegador, cotizaciones (Supabase simulado) | 35/35: totales con ITBIS, catálogo, costo y margen, guardado, autorización de descuento, enlace y WhatsApp, aceptada bloqueada, convertir y duplicar, página pública (documento, sin costos, noindex, aceptación con nombre y términos, enlace inválido, vencida), desde solicitud, rol comercial y móvil a 390 y 320 px |
| Regresión: fase 1 (37/37) y CRM (42/42) | OK |

## Despliegue

**Estado: aplicada en `web-studio` el 16 dic 2026** (versión `20261216201650`), igual al archivo del repo. Prueba en producción dentro de una transacción revertida: el borrador existente conserva ITBIS 0 %; 10 000 + ITBIS 18 % = 11 800, anticipo 5 900, margen 6 000; descuento sin autorizar bloqueado; anónimo sin acceso a tablas; enlace público marca «vista», no muestra costos y no expone borradores; aceptación única; conversión idempotente; dashboard correcto.

1. Aplicar `20261219000000_fase3_cotizaciones.sql` en Supabase **antes** de desplegar este código. Es aditiva, y el código actual sigue funcionando con ella. Mientras se despliega, una cotización creada con el editor anterior tomaría ITBIS 18 % sin mostrarlo, así que conviene mergear justo después.
2. Mergear este PR.
3. Revisar en Configuración el ITBIS, el anticipo y el descuento máximo, y en Catálogo los costos internos (hoy todos en 0).
