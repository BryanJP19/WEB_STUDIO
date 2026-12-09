# Pendientes y recomendaciones

## Requiere acción del propietario (no se hizo por necesitar cuentas, gastos o autorización)

1. **Crear el proyecto de Supabase** y ejecutar `supabase/migrations` + `supabase/seed.sql`; crear el usuario admin (`docs/SUPABASE.md`).
2. **Variables en Vercel**: `VITE_SITE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, y opcionalmente GA4 y Search Console.
3. **Revisar precios y límites de los paquetes** (`src/config/pricing.ts`): Starter RD$4,500, Business RD$8,500, Premium RD$15,000–25,000, mantenimiento RD$500 / 1,000 / desde 2,000. Las funciones avanzadas (pagos en línea, integraciones, automatizaciones) están marcadas «a evaluar» con importes iniciales configurables — confirma o ajusta.
4. **Correo de contacto**: `site.email` está vacío, por eso no se muestra. Añádelo cuando tengas un correo profesional.
5. **Testimonios reales**: la sección está oculta hasta que añadas testimonios con permiso del cliente.
6. **Dominio propio** (recomendado como primer gasto, ~US$10–15/año) y verificación en Search Console.
7. **Imagen Open Graph** (`public/og-image.png`): es la imagen original (azul marino + cian), coherente con la paleta restaurada; revisar que el texto siga vigente.
8. **Revisión legal** de privacidad y términos si el volumen de clientes crece.

## Funciones no incluidas en esta versión

- Subida de archivos a Supabase Storage desde el panel (entregables, logos).
- Envío automático de correos y avisos (n8n / Edge Function) — procedimiento en `docs/INTEGRACIONES.md`.
- Recordatorio automático de cobro de mantenimiento (hoy: contratos + registro manual del cobro).
- Usuarios con rol `staff` con permisos limitados (el esquema tiene el rol; las políticas solo dan acceso a `admin`).
- Recuperación de contraseña desde el panel (hoy: desde Supabase → Authentication).
- Pasarela de pago real en la plantilla de tienda (hoy: pedido por WhatsApp).
- Pruebas end-to-end en CI (las verificaciones con navegador se ejecutaron en local; ver `docs/05-PRUEBAS.md`).

## Recomendaciones para la próxima versión

1. **Automatización de leads** con n8n: aviso inmediato por correo/Telegram al recibir una solicitud.
2. **Estudio de caso por proyecto**: añadir resultados medibles solo cuando el cliente los confirme.
3. **Blog/guías** (p. ej. «Cuánto cuesta una página web en RD») para atraer búsquedas; requiere contenido propio y constante.
4. **Pruebas e2e** con Playwright en GitHub Actions sobre cada PR.
5. **Página por sector** (clínicas, restaurantes, barberías) enlazada a su plantilla, cuando haya proyectos reales del sector.
6. **Facturación**: si se necesitan comprobantes fiscales (NCF), integrar un servicio autorizado; el panel actual no emite facturas fiscales.
