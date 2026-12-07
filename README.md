# Bryan Jiménez | Web Studio

Landing page para vender páginas web a negocios en República Dominicana.
Hecha con React 18 + Vite y publicada en Vercel: https://web-studio-pied-six.vercel.app/

## Comandos

| Comando           | Qué hace                                                        |
| ----------------- | --------------------------------------------------------------- |
| `npm install`     | Instala las dependencias (la primera vez)                       |
| `npm run dev`     | Servidor local con recarga automática                           |
| `npm run build`   | Genera la versión de producción en `dist/` (ya prerenderizada)  |
| `npm run preview` | Sirve `dist/` para revisarla antes de publicar                  |
| `npm run lint`    | Revisa el código con ESLint                                     |

## Dónde cambiar cada cosa

Casi todo el contenido está en **`src/data/content.js`**:

- `WHATSAPP`: número de WhatsApp (código de país + número, sin símbolos).
- `packages` / `maintenance`: paquetes y planes, con precios en pesos (DOP).
- `projects`: casos del portafolio. Cada captura va en `public/` en dos tamaños:
  `nombre.webp` (1200 px de ancho) y `nombre-640.webp` (640 px, para móvil).
- `sectors`, `steps`, `faqs`, `navLinks`: sectores, proceso, preguntas y menú.

Otros archivos:

- `index.html`: título, descripción, imagen para redes (`public/og-image.png`, 1200×630) y datos para Google.
- `public/sitemap.xml` y `public/robots.txt`: actualiza el dominio si cambias de URL.
- `src/context/CurrencyContext.jsx`: tasas de cambio de respaldo.
- `src/styles/variables.css`: colores, bordes y sombras.

## Cómo funciona

- **Prerenderizado:** `npm run build` genera el HTML completo de la página
  (`src/entry-server.jsx` + `scripts/prerender.js`), así Google y las vistas previas de
  WhatsApp ven todo el contenido sin ejecutar JavaScript. Las preguntas de `faqs` se
  publican también como datos estructurados `FAQPage`.
- **Contacto sin servidor:** el formulario y los botones abren WhatsApp con el mensaje ya escrito.
- **Monedas:** los precios se convierten con tasas de `open.er-api.com` (guardadas 12 h);
  si falla, se usan las de respaldo.
- **Analítica:** Vercel Analytics cuenta visitas y el evento `WhatsApp` con su origen
  (`hero`, `boton-flotante`, `paquete-<id>`, `portafolio-<id>`, `formulario`...).
  Actívala en el panel de Vercel → *Analytics*. Los eventos personalizados requieren el plan Pro.
- **Tipografía:** Plus Jakarta Sans servida desde el propio sitio (`@fontsource`).

## Demos para prospectos

- **`/demo/crear.html`**: llena los datos de una clínica y te da el enlace de su demo y el
  mensaje de WhatsApp listo para enviar.
- **`/demo/dental/`**: demo de clínica dental que se personaliza con el enlace
  (`?nombre=…&doctor=…&ciudad=…&dir=…&tel=…&color=…`). La barra superior lleva al dueño a tu WhatsApp.
- Ambas están ocultas a Google (`noindex` y `Disallow: /demo/` en `robots.txt`).
