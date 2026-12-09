# Integraciones

Estado real: **solo están activas las que tienen configuración**. Nada se simula: si una integración no está conectada, el panel (Configuración → Integraciones) lo muestra como «No conectado».

| Integración | Estado en el código | Qué hace falta | Coste |
|---|---|---|---|
| WhatsApp (enlaces `wa.me`) | **Activa** | Número en `src/config/site.ts` | Gratis |
| Supabase (BD, auth, leads) | Lista, se activa con variables | Ver `docs/SUPABASE.md` | Gratis (plan Free) |
| Vercel Analytics | Activa en el código | Activarla en Vercel → Analytics | Gratis (Hobby, con límites) |
| Google Analytics 4 | Lista, se activa con variable | `VITE_GA_MEASUREMENT_ID` | Gratis |
| Google Search Console | Lista | Verificación DNS (recomendada) o `VITE_GSC_VERIFICATION`; enviar `sitemap.xml` | Gratis |
| PDF de cotizaciones | **Activa** | Vista imprimible `/admin/cotizaciones/:id/imprimir` → «Guardar como PDF» | Gratis |
| WhatsApp Business API | No conectada | Cuenta Meta Business verificada + número dedicado | Por conversación (Meta) |
| Correo transaccional | No conectada | Resend o Brevo + dominio propio | Gratis hasta cierto volumen |
| Google Calendar | No conectada | n8n con credencial OAuth de Google | Gratis |
| n8n (automatizaciones) | No conectada | n8n Cloud o autoalojado | n8n Cloud ~US$20/mes; autoalojado desde ~US$5/mes |
| Supabase Storage | No conectada | Bucket privado + políticas | Incluido en Free (1 GB) |

> Presupuesto indicado: RD$1,000–2,500/mes. Con Vercel Hobby + Supabase Free + GA4 + Search Console el coste mensual es RD$0; el dominio propio (~US$10–15/año) es el primer gasto recomendado. **No se ha contratado ni activado ningún servicio de pago.**

## Google Search Console

1. <https://search.google.com/search-console> → **Agregar propiedad**.
2. Con dominio propio: tipo **Dominio** y registro TXT en el DNS (recomendado).
   Sin dominio (`*.vercel.app`): tipo **Prefijo de URL** → método «Etiqueta HTML» → copia solo el valor `content` en `VITE_GSC_VERIFICATION` y vuelve a desplegar.
3. **Sitemaps** → envía `https://TU-DOMINIO/sitemap.xml`.

## Google Analytics 4

1. Crea una propiedad GA4 y un flujo web; copia el ID `G-XXXXXXXXXX` en `VITE_GA_MEASUREMENT_ID`.
2. Se carga después de la página, nunca en `/admin`, y la CSP de `vercel.json` ya permite sus dominios.
3. Eventos enviados (a GA4 y a Vercel Analytics): `whatsapp` (con `origen` del botón), `formulario` y `cotizador`. En Vercel, los eventos personalizados solo se ven en el plan Pro; las visitas sí en el plan gratuito.
4. Si usas GA4 con visitantes de la UE, añade un aviso/consentimiento de cookies.

## n8n: aviso de nueva solicitud (recomendado como primera automatización)

1. En Supabase → **Database → Webhooks** → nuevo webhook sobre `public.leads`, evento `INSERT`, destino = URL del Webhook de n8n (usa un encabezado secreto, p. ej. `x-webhook-secret`).
2. En n8n: *Webhook* → comprobar el encabezado → *IF* `source = cotizador` → enviar correo (Resend/Gmail) o mensaje de Telegram con nombre, teléfono y estimado.
3. Opcional: crear evento en **Google Calendar** para el seguimiento al día siguiente.
4. El secreto del webhook vive solo en Supabase y n8n, **nunca** en variables `VITE_`.

## WhatsApp Business API (futuro)

Hoy los botones abren WhatsApp con el mensaje preescrito, sin coste. Para respuestas automáticas o plantillas de mensaje hace falta la API de Meta (Cloud API): cuenta Business verificada, número que no esté en la app normal, plantillas aprobadas y un servidor (n8n o Edge Function de Supabase) que guarde el token. No se debe llamar a la API desde el navegador.

## Correo transaccional

Opción simple: Resend (dominio verificado) desde una **Edge Function** de Supabase disparada por el webhook de `leads`. La clave de Resend se guarda como *secret* de la función (`supabase secrets set RESEND_API_KEY=...`), nunca en el frontend.

## Supabase Storage (archivos de proyectos)

1. **Storage → New bucket** `proyectos`, **privado**.
2. Política: solo `public.is_admin()` puede leer/escribir (`storage.objects`, `bucket_id = 'proyectos'`).
3. Enlaces para clientes con URLs firmadas temporales. La subida desde el panel no está implementada todavía (ver `docs/06-PENDIENTES.md`).
