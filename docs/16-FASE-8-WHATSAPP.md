# Fase 8 · WhatsApp Cloud API

Fecha: 17 dic 2026. Continúa `15-FASE-7-SOPORTE.md`. Es el «ajuste 1» del plan de `08-AUDITORIA-PLATAFORMA.md`: el canal de WhatsApp va antes que la IA, y se prueba primero con respuestas humanas desde el panel.

## Qué hace

- Cada mensaje que llega al número del negocio entra al panel (**WhatsApp** en el menú).
- Si el número coincide con un cliente, la conversación se enlaza a ese cliente. Si es un número nuevo, se crea una **solicitud** con origen «WhatsApp» y aparece en Solicitudes y en el dashboard, como las del formulario web.
- El equipo (administración, comercial y soporte) puede:
  - leer las conversaciones;
  - asignarlas a una persona;
  - responder desde el panel;
  - cerrarlas.
- Las respuestas salen por el número del negocio. La base las valida antes de enviarlas: comprueba el permiso y que estemos dentro de la **ventana de 24 h** de WhatsApp.
- Se muestran los estados de entrega (enviado, entregado, leído, no se envió) con el motivo de cada fallo.
- Si el número se conecta en modo **coexistencia**, lo que se escribe desde la app del teléfono también aparece en el panel, como «Desde el teléfono».

**Sin conexión no se simula nada.** Mientras faltan los datos de Meta, la bandeja muestra un aviso y no ofrece el botón de enviar. Los mensajes siguen llegando solo a la app del teléfono, como hoy.

## Decisiones de arquitectura

1. **Dos Edge Functions de Supabase, con los secretos solo ahí** (ADR 1 y 5 de la auditoría).
   - `whatsapp-webhook` recibe los eventos de Meta. Verifica la firma `X-Hub-Signature-256` con el App Secret antes de tocar la base y se despliega sin JWT, porque Meta no envía uno.
   - `whatsapp-send` envía las respuestas. El token de Meta nunca llega al navegador.
2. **La base decide; las funciones solo transportan.**
   - `wa_ingest()` interpreta el evento. Solo la puede ejecutar `service_role`.
   - El id de cada mensaje de Meta es único, así que si Meta reintenta el webhook no se duplica nada.
   - `wa_queue_reply()` corre con la sesión de quien responde: valida el permiso `whatsapp.editar` y la ventana de 24 h, y deja el mensaje «pendiente».
   - `wa_mark_result()` lo marca enviado o fallido. Solo la puede ejecutar `service_role`.
3. **Nadie escribe mensajes directamente en las tablas.**
   - El equipo solo puede cambiar el responsable, el estado, los enlaces y el contador de no leídos, y este último solo a cero.
   - Los mensajes no se editan ni se borran.
4. **Permisos nuevos:** `whatsapp.ver` y `whatsapp.editar`, para admin, comercial y soporte.
   - Finanzas y desarrollo no ven las conversaciones.
   - Los clientes del portal tampoco.
   - Solo se puede asignar una conversación a alguien con acceso a WhatsApp.
5. **Multimedia.** Por ahora se guarda el texto o el pie de fotos, audios y documentos, no el archivo. Descargarlo exige el token y almacenamiento privado; queda para el módulo de documentos.
6. **Plantillas.** Fuera de la ventana de 24 h, WhatsApp solo permite plantillas aprobadas por Meta. El panel lo explica y no deja escribir. Las plantillas quedan para la fase siguiente, junto con los avisos automáticos.

## Conectar el número sin interrumpirlo

El número **+1 (809) 405-0662** funciona hoy en la app WhatsApp Business. Según la documentación de Meta, hay dos maneras de usar en la Cloud API un número que ya está en la app:
- **borrar la cuenta de la app**, lo que interrumpe su uso;
- **entrar por un proveedor que soporte la «coexistencia»**: la app y la API funcionan a la vez en el mismo número y se conserva el historial.

| Opción | Qué implica | Riesgo para el número actual |
|---|---|---|
| **A. Número de prueba de Meta** *(recomendado ahora)* | Meta da un número de prueba gratuito en la app de desarrollador. Sirve para probar todo el flujo (webhook, bandeja, respuestas) con hasta 5 números de destino verificados. | Ninguno |
| **B. Coexistencia vía proveedor** (BSP o Tech Provider) | El número sigue en la app del teléfono y además entra a la API. Requiere contratar un proveedor que lo ofrezca. Los eventos llegan en el mismo formato, y el webhook ya procesa los ecos de la app (`smb_message_echoes`). Si el proveedor usa su propia URL de envío, hay que ajustar `whatsapp-send`, un cambio pequeño. | Bajo: no se borra la cuenta |
| **C. Mover el número a la API** | Se borra la cuenta de la app y el número queda solo en la API. | **Alto**: se pierde la app en el teléfono. No se recomienda. |
| **D. Un segundo número solo para la API** | Un número nuevo y sin WhatsApp para la API; el actual sigue igual. | Ninguno, pero los clientes ven dos números |

**Plan propuesto:** A ahora para validar en producción, y B cuando decidas el proveedor. Nada de esto toca el número actual hasta que tú lo decidas.

## Configuración (la hace el propietario)

1. En **Meta for Developers**, crea una app de tipo *Business* y añade el producto **WhatsApp**. Anota:
   - el **Phone number ID** del número de prueba o del real;
   - el **App Secret** (Configuración → Básica).
2. Crea un **usuario del sistema** en Meta Business Suite y genera un **token permanente** con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`. El token temporal de 24 h sirve solo para una prueba rápida.
3. Despliega las funciones y guarda los secretos en Supabase (nunca en Vercel ni en el repo):
   ```bash
   supabase functions deploy whatsapp-webhook --no-verify-jwt --project-ref cvcjscbrgdjapzhmfyvz
   supabase functions deploy whatsapp-send --project-ref cvcjscbrgdjapzhmfyvz
   supabase secrets set --project-ref cvcjscbrgdjapzhmfyvz \
     WA_VERIFY_TOKEN="<texto largo inventado por ti>" \
     WA_APP_SECRET="<App Secret>" \
     WA_ACCESS_TOKEN="<token permanente>" \
     WA_PHONE_NUMBER_ID="<Phone number ID>" \
     ALLOWED_ORIGINS="https://web-studio-pied-six.vercel.app"
   ```
   `WA_GRAPH_VERSION` es opcional; por defecto es `v26.0`.
4. En Meta → WhatsApp → Configuración → **Webhook**:
   - URL de devolución de llamada: `https://cvcjscbrgdjapzhmfyvz.supabase.co/functions/v1/whatsapp-webhook`
   - Token de verificación: el mismo `WA_VERIFY_TOKEN`.
   - Suscríbete al campo **messages**, y también a **smb_message_echoes** si usas coexistencia.
5. Escribe al número desde un teléfono. El mensaje debe aparecer en **Panel → WhatsApp** en menos de 20 segundos, con el aviso de conexión ya desaparecido.

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` · `build` · `deno check` de las dos funciones | OK |
| Vitest | 114/114. Nuevas (18): firma HMAC (válida, otro secreto, cuerpo alterado, sin cabecera, sin secreto), verificación GET, errores de la Graph API, configuración; ventana de 24 h, formato de números, orden y «sin responder» |
| `npm run test:sql` | 293/293. Nuevas (29): `wa_ingest` solo para service_role; cliente conocido enlazado sin crear solicitud; reintento sin duplicar; número nuevo → solicitud «whatsapp» con nombre, teléfono y primer mensaje; imagen con su pie; sin solicitudes repetidas; el público no puede crear solicitudes «de WhatsApp»; evento ajeno rechazado; quién ve y quién responde; nadie escribe mensajes directamente; respuesta pendiente con texto limpio, leída y asignada; finanzas no responde; ventana de 24 h; resultado solo desde la función; «leído» no retrocede; fallo con motivo; ecos de la app; asignar solo a quien atiende WhatsApp; no alterar número ni contador; un mensaje nuevo reabre; dashboard |
| Funciones en Deno con Supabase simulado | Webhook: challenge correcto, token incorrecto → 403, firma válida → `wa_ingest` → 200, sin firma → 401. Envío: `configured`, sin sesión → 401, el rechazo de la base llega al panel, sin secretos → 503, CORS |
| Navegador (Supabase y función simulados) | 26/26: menú y alerta del dashboard; vistas y etiquetas; aviso sin conexión y sin botón de enviar; leída al abrir; conversación con autor, estado, imagen y fallo; enviar; rechazo con el texto conservado; asignar y cerrar; ventana cerrada; solicitud enlazada; ficha del cliente; finanzas sin acceso; 375 px |
| Regresión: panel, CRM, cotizaciones, facturación, proyectos, portal, soporte | OK. Se actualizaron dos pruebas que ya no aplicaban (el rol finanzas entra al panel desde la fase 4; el menú tiene ahora otro enlace «WhatsApp») |

## Despliegue

1. Aplicar `20261224000000_fase8_whatsapp.sql` y mergear. Es aditiva: sin las funciones, el panel muestra la bandeja vacía con el aviso de conexión.
2. Desplegar las funciones y configurar Meta (sección anterior). Se puede hacer más tarde sin tocar el código.

## Estado: migración aplicada en producción (18 dic 2026)

La migración `fase8_whatsapp` (versión `20261218123357`) está aplicada en Supabase `web-studio` y coincide con el archivo del repo. Las Edge Functions están desplegadas (18 dic 2026, versión 1): `whatsapp-webhook` sin JWT, que responde 403 a un token de verificación incorrecto, y `whatsapp-send` con JWT, que rechaza llamadas sin sesión. **Faltan los secretos de Meta**: la bandeja muestra el aviso «faltan los datos de Meta».

Prueba en producción dentro de una transacción revertida (no quedó ningún dato):

| Comprobación | Resultado |
|---|---|
| El equipo intenta inyectar eventos (`wa_ingest`) | Bloqueado |
| Webhook con 2 mensajes / reintento | 2 recibidos / 0 (no duplica) |
| Número de un cliente | Enlazado a su ficha, sin solicitud |
| Número nuevo | Solicitud «whatsapp» con nombre y teléfono |
| Comercial responde | Mensaje pendiente con texto limpio |
| El equipo marca el envío, inserta mensajes, sube el contador o asigna a finanzas | Bloqueado |
| Estado «leído» desde Meta | Aplicado |
| Responder fuera de 24 h | Bloqueado |
| Dashboard de comercial | 1 conversación sin leer |
| Finanzas: ver conversaciones o mensajes, responder | 0 / 0 / bloqueado |
| Visitante sin sesión; solicitud falsa «de WhatsApp» | Sin acceso / bloqueada |

## Pendiente para fases siguientes

- Plantillas aprobadas por Meta, para escribir fuera de las 24 h y enviar avisos (cotización enviada, factura emitida, ticket respondido).
- Descarga de fotos, audios y documentos a almacenamiento privado.
- Fase 9: IA de ventas sobre este mismo canal, con traspaso a una persona.
- Tiempo real (Supabase Realtime) en lugar de consultar cada 10–20 s.
