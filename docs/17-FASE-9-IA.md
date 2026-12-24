# Fase 9 · Web Studio AI

Fecha: 23 dic 2026. Continúa `16-FASE-8-WHATSAPP.md`. Corresponde a la fase 9 del plan de `08-AUDITORIA-PLATAFORMA.md`: «las herramientas devuelven datos reales; preguntas sin datos ⇒ "no tengo ese dato"».

## Qué hace

| Asistente | Dónde | Quién lo usa | Qué puede hacer |
|---|---|---|---|
| **Ventas** | Botón «¿Dudas? Pregúntame» en la web pública, abajo a la izquierda | Visitantes | Explicar paquetes y planes, **estimar precios con el mismo motor del cotizador** y registrar una solicitud cuando la persona deja nombre, teléfono y permiso |
| **Soporte** | Portal → Soporte → «Preguntar al asistente» | Clientes con acceso al portal | Contar cómo van sus proyectos, sus facturas y saldo, sus cotizaciones y solicitudes; si hace falta una persona, abrir una solicitud de soporte con su confirmación |
| **Panel** | Panel → Asistente IA | Equipo (cada rol ve solo lo suyo) | Consultar el resumen del negocio, buscar clientes, ver la ficha de un cliente, facturas pendientes, cotizaciones abiertas, tareas y tickets. **Solo lectura** |

El **Centro de IA** (Panel → Centro de IA, solo `ia.administrar`) permite:
- encender o apagar cada asistente;
- fijar su límite diario;
- escribir notas del negocio (horario, zonas, formas de pago);
- ver el consumo de 14 días;
- revisar cada conversación con las herramientas que usó.

**Los tres asistentes empiezan apagados.** Sin la clave de IA no aparece ningún botón en la web. En el panel y el portal se muestra un aviso honesto.

## Proveedor: Gemini (Google), nivel gratuito

El propietario pidió un proveedor gratuito mientras no haya ingresos. Gemini tiene un nivel gratuito con límites por minuto y por día.

**Condición importante del nivel gratuito:** Google puede usar lo que se envía y lo que se responde para mejorar sus productos, y personas pueden revisarlo. En el nivel de pago no lo hace.

Por eso se recomienda:
- con la clave gratuita, encender solo **Ventas**, porque maneja información pública;
- encender **Soporte** y **Panel**, que envían datos reales de clientes, cuando se active la facturación en Google AI Studio.

El Centro de IA lo recuerda en cada asistente. La política de privacidad del sitio ahora explica el asistente.

## Decisiones de arquitectura

1. **Una Edge Function (`ai-chat`) y la clave solo en Supabase**, nunca en el navegador ni en Vercel (ADR 1 y 5).
   - El proveedor está detrás de una interfaz (`AIProvider`). Cambiar a Claude u OpenAI es añadir un archivo, sin tocar los asistentes.
   - El modelo se configura por secreto (`AI_MODEL`), porque Google cambia los nombres de modelo a menudo.
2. **La IA nunca ejecuta SQL ni ve más que la persona** (ADR 5). Cada asistente tiene herramientas con nombre fijo.
   - Ventas usa el catálogo y el motor de precios.
   - Soporte usa las funciones `portal_*` con la sesión del cliente.
   - Panel usa la API con la sesión de la persona del equipo, así que la RLS decide qué ve.
   - Si una herramienta no trae datos, la instrucción obliga a decir «no tengo ese dato».
3. **Los precios no los inventa la IA.**
   - El motor del cotizador se separó en `src/features/quote/engine.ts`, sin dependencias. Lo usan la web y la Edge Function.
   - El catálogo se exporta a `supabase/functions/_shared/catalog.ts`. Una prueba falla si deja de coincidir con `config/pricing.ts` o si el motor da otro total.
   - La estimación que se guarda en la solicitud la calcula el servidor, no la IA.
4. **La base decide los límites y guarda el historial.**
   - `ai_begin`, `ai_finish`, `ai_create_lead` y `ai_link_ticket` solo las ejecuta `service_role`.
   - Nadie del equipo puede escribir conversaciones ni mensajes desde la API.
   - Límites:
     - un tope diario por asistente (configurable);
     - 40 preguntas en 24 h por conexión en la web;
     - 60 mensajes por conversación.
5. **Privacidad del visitante.** No se guarda su IP. Se guarda un resumen (hash) diario de la conexión, solo para el límite, y un identificador aleatorio de su navegador.

## Configuración (la hace el propietario)

1. Entra en **aistudio.google.com** con tu cuenta de Google y pulsa **Get API key** → **Create API key**.
2. En AI Studio, copia el **identificador exacto** de un modelo *Flash* gratuito; aparece al elegir el modelo.
3. En **Supabase → Edge Functions → Secrets**, crea:
   - `GEMINI_API_KEY` = la clave
   - `AI_MODEL` = el identificador del modelo
   - `ALLOWED_ORIGINS` = `https://web-studio-pied-six.vercel.app` (ya puede existir por WhatsApp)
4. Despliega la función `ai-chat`, con verificación de JWT activa.
5. En **Panel → Centro de IA**, enciende **Ventas** y escribe las notas del negocio. Abre la web y prueba el botón «¿Dudas? Pregúntame».

## Verificación

| Prueba | Resultado |
|---|---|
| `typecheck` · `lint` · `build` · `deno check` y arranque de `ai-chat` en Deno | OK. Sin claves, `ai-chat` responde `configured: false` y 503 al enviar, sin llamar a nadie. |
| Vitest | 149/149. Nuevas (35): |
| | **Motor:** el catálogo coincide con `pricing.ts` y el motor da los mismos totales que el cotizador en 4 casos. |
| | **Bucle de herramientas:** ejecución, devolución de las firmas de Gemini, herramienta no permitida, error de herramienta, corte a los 5 pasos. |
| | **Ventas:** estimación igual al cotizador, tipo inventado rechazado, la solicitud lleva la estimación del motor y no la de la IA, teléfono obligatorio, instrucciones. |
| | **Soporte y panel:** identificadores validados, solicitud creada y enlazada, búsqueda sin inyección de filtros, «no encontrado» sin inventar, periodo por defecto, «solo mías». |
| | **Gemini:** clave en cabecera (no en la URL), traducción de errores. |
| | **Función:** estado, 503 sin configurar, flujo completo con la service key, herramientas con la sesión de la persona, 401/403 según rol, límites → 429, IA caída → respuesta amable registrada, fecha de RD. |
| | **Memoria del navegador.** |
| `npm run test:sql` | 326/326. Nuevas (33): |
| | **Configuración y equipo:** apagados por defecto; estado público sin datos; solo `ia.administrar` enciende y escribe notas (con bitácora); nadie del equipo escribe conversaciones. |
| | **Conversaciones:** mensaje limpio; historial en orden; otro visitante u otro asistente no continúan una conversación ajena; validaciones; consumo y herramientas registrados. |
| | **Solicitudes:** solicitud `chat_ia` con la estimación del motor, sin duplicar y con teléfono obligatorio; el público no puede crear solicitudes `chat_ia`; el formulario público sigue funcionando. |
| | **Límites:** diario, por conexión y por conversación. |
| | **Quién ve qué:** cada persona ve solo sus conversaciones del panel; el administrador ve todas; comercial no ve consumo; otro cliente no continúa la conversación; el cliente no lee las tablas; no se enlaza un ticket ajeno; derivación correcta. |
| Navegador (Supabase y función simulados) | 24/24: |
| | **Web:** sin botón si la IA está apagada; botón y aviso de privacidad; sugerencia; identificador de visitante; continuidad de la conversación (Enter envía); guardado y reapertura; límite con el texto conservado; móvil a pantalla completa. |
| | **Panel:** asistente del panel; comercial no entra al Centro; aviso sin configurar. |
| | **Centro de IA:** aviso, tarjetas, consumo, encender y guardar notas, historial con herramientas. |
| | **Portal:** asistente de soporte, aviso de solicitud creada, botón oculto si está apagado. |
| Regresión: WhatsApp, portal, panel, cotizaciones, soporte | OK |

## Despliegue

1. Aplicar `20261225000000_fase9_ia.sql` y mergear. Es aditiva y deja todo apagado.
2. Desplegar la Edge Function `ai-chat`.
3. Configurar la clave y el modelo, y encender Ventas en el Centro de IA.

## Estado: migración aplicada en producción (24 dic 2026)

La migración `fase9_ia` (versión `20261224073946`) está aplicada en Supabase `web-studio` y coincide con el archivo del repo. Los tres asistentes quedaron **apagados**. La Edge Function `ai-chat` está desplegada (24 dic 2026, versión 1, con verificación de JWT). Faltan los secretos `GEMINI_API_KEY` y `AI_MODEL`, que el propietario guarda en Supabase.

Prueba en producción dentro de una transacción revertida (no quedó ningún dato):

| Comprobación | Resultado |
|---|---|
| Estado inicial / estado público para visitantes | Todo apagado / solo encendido-apagado, sin leer la tabla |
| Abrir conversación con el asistente apagado | Bloqueado |
| Comercial enciende un asistente / administrador | 0 filas / 3 encendidos |
| El equipo llama a `ai_begin` o escribe mensajes directamente | Bloqueado |
| Conversación de ventas: historial, otro visitante | 3 mensajes en orden / bloqueado |
| Solicitud desde el chat / repetirla | `chat_ia` con RD$4,500 del motor / la misma, sin duplicar |
| Consumo del día | 2 mensajes, 100 tokens de entrada |
| Enlazar el ticket de otro cliente / otro cliente continúa la conversación | No se enlaza / bloqueado |
| Comercial ve sus conversaciones, sin consumo; finanzas; administrador | 1, 0 / 0 / las 3 |
| Visitante crea solicitud «chat_ia» / formulario público normal | Bloqueado / funciona |

Avisos de Supabase: solo `ai_public_status`, que es público a propósito y únicamente dice qué asistente está encendido.

## Pendiente para fases siguientes

- Ventas por WhatsApp, cuando la Cloud API esté conectada: el mismo asistente sobre `wa_conversations`, con traspaso a una persona.
- Base de conocimiento (pgvector) con preguntas frecuentes y casos del portafolio.
- Protección anti-robots (Cloudflare Turnstile) si el chat público recibe abuso.
- Respuestas en streaming.
