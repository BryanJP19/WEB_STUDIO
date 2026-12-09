# Pruebas

## Automáticas (`npm run check`)

`npm run check` = `typecheck` + `lint` + `test`. 28 pruebas con Vitest:

| Archivo | Qué comprueba |
|---|---|
| `utils/format.test.ts` | Formato RD$ y fechas |
| `utils/validation.test.ts` | Teléfonos, correos, saneado de texto |
| `features/quote/calculator.test.ts` | Reglas del cotizador: base, páginas/secciones extra, funciones incluidas, «a evaluar», rango y mantenimiento |
| `features/admin/lib/finance.test.ts` | Ingresos/gastos/neto, rangos de fechas, reporte mensual, pendiente ≠ ingreso, margen, totales de cotización |
| `services/whatsapp.test.ts` | Enlace `wa.me` y mensaje armado |
| `seo/head.test.ts` | Title, canonical, OG/Twitter, `noindex`, escape de atributos y del JSON-LD |
| `routes/paths.test.ts` | Todas las rutas pedidas se prerenderizan, slugs únicos, plantillas registradas |

## Verificaciones realizadas en esta entrega

- **Build + prerender**: 18 rutas, 404, `app.html`, `sitemap.xml`, `robots.txt`.
- **Navegador (Playwright, escritorio y móvil)**: todas las rutas responden con su título, sin errores de consola ni de hidratación, sin desbordamiento horizontal; menú móvil (abrir/Escape).
- **Cotizador**: precarga desde `?paquete=`, validaciones, estimado con pagos en línea («a evaluar»), resumen de WhatsApp.
- **Contacto**: validación y pantalla de éxito con enlace de WhatsApp.
- **Plantillas**: las 5 demos en escritorio y móvil; pedido del restaurante, búsqueda/filtros/carrito de la tienda.
- **Panel** (con la API de Supabase simulada en la prueba): login correcto e incorrecto, dashboard, todas las pantallas, crear cliente con validación, convertir solicitud en cliente, registrar pago, guardar cotización con partidas, vista imprimible.
- **SQL** (PostgreSQL en PGlite): migración re-ejecutable, seed, RLS (anónimo solo inserta leads; usuario sin rol no ve nada ni se autopromueve; admin gestiona), saldos, totales, restricciones.
- **Accesibilidad**: axe-core (WCAG 2 A/AA + buenas prácticas) sin incidencias en 12 páginas.
- **Rendimiento** (móvil emulado, CPU ×4, red lenta, servidor local): LCP 0,5–1,0 s, CLS 0.
- **Dependencias**: `npm audit` sin vulnerabilidades.

## Lista manual antes de cada publicación

### Sitio público
- [ ] Home: hero, servicios, portafolio, precios (cambiar moneda), FAQ, contacto.
- [ ] Menú en móvil: abre, navega, cierra con Escape.
- [ ] Cada servicio (`/servicios/...`) y cada proyecto (`/portafolio/...`) carga y sus botones llevan a WhatsApp/cotizador.
- [ ] Cotizador: elegir paquete desde precios → llega preseleccionado; enviar → mensaje de WhatsApp correcto.
- [ ] Formulario de contacto: errores visibles; con Supabase, aparece en **Panel → Solicitudes**.
- [ ] Botón flotante de WhatsApp abre el número correcto.
- [ ] `/no-existe` muestra la página 404.
- [ ] Vista previa al compartir el enlace en WhatsApp (imagen y título).

### Plantillas
- [ ] Las 5 demos cargan; formularios y pedidos abren WhatsApp con «[Demo plantilla …]».

### Panel
- [ ] `/admin` sin sesión → login; usuario sin rol admin → aviso «Sin permisos».
- [ ] Crear cliente → proyecto → cotización con partidas → imprimir/PDF.
- [ ] Registrar pago en un proyecto → baja el «Pendiente por cobrar» y sube «Cobrado».
- [ ] Finanzas: filtro por fechas, reporte mensual y rentabilidad coherentes.

### Técnico
- [ ] `npm run check` y `npm run build` sin errores.
- [ ] `https://TU-DOMINIO/sitemap.xml` y `/robots.txt` accesibles.
- [ ] Cabeceras de seguridad presentes (por ejemplo con <https://securityheaders.com>).
- [ ] PageSpeed Insights (móvil) de la home y una página de servicio.
