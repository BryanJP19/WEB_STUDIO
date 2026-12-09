# Plantillas comerciales

Cinco plantillas sectoriales, cada una con identidad, estructura y flujo propios. Se ven en `/plantillas` y cada demo en `/plantillas/:id` (no indexadas: `noindex` y bloqueadas en `robots.txt`).

| id | Sector | Identidad | Flujo principal |
|---|---|---|---|
| `corporate` | Empresas, despachos, consultoras | Azul marino + dorado, serif, sobria | Áreas de servicio → equipo → formulario de consulta |
| `dental` | Clínicas dentales y médicas | Turquesa claro, formas redondeadas | Tratamientos filtrables → seguros → solicitud de cita |
| `restaurant` | Restaurantes y cafeterías | Oscuro cálido, serif itálica | Menú por pestañas con cantidades → pedido por WhatsApp → reserva de mesa (con nº de personas) |
| `barber` | Barberías y salones | Negro + lima neón, mayúsculas condensadas | Lista de precios → estilos → equipo → reserva de turno |
| `ecommerce` | Tiendas online | Claro, minimalista, verde botella | Categorías → catálogo con búsqueda y filtros → carrito → pedido por WhatsApp |

## Estructura

```
src/features/templates/
  registry.ts            # metadatos (nombre, sector, paleta) + carga diferida de cada plantilla
  shared.ts              # TemplateBusiness, SectionToggles, isOn()
  TemplateFooter.tsx     # pie común
  templates-base.css     # contenedor, navegación fija, secciones
  <id>/config.ts         # tipos de configuración + datos DEMO (ficticios)
  <id>/<Nombre>Template.tsx
  <id>/<id>.css          # tema propio (sobrescribe variables de tokens.css dentro de .tpl-<id>)
```

## Adaptar una plantilla a un cliente

1. Copia `config.ts` de la plantilla y reemplaza los datos demo por los del cliente (`business`: nombre, WhatsApp con código de país, teléfono, dirección, horario; textos; servicios/menú/productos y precios **confirmados por el cliente**).
2. Renderiza el componente con esa configuración: `<RestaurantTemplate config={clienteConfig} />`.
3. Oculta secciones con `sections`: `{ gallery: false, story: false }`. Las claves disponibles están en el tipo `*Section` de cada `config.ts`.
4. Imágenes: los bloques de color de galería/productos son marcadores. En `ecommerce`, cada producto acepta `image` (ruta en `/public`, idealmente `.webp` ≤ 1200 px). En restaurante y barbería, sustituye los bloques por `<img loading="lazy">` con fotos reales del negocio.
5. Quita el prefijo `[Demo plantilla …]` de los mensajes de WhatsApp (está en el componente para identificar los contactos que llegan desde las demos).
6. SEO: al publicar como sitio independiente, define título, descripción, URL canónica y Schema.org (`LocalBusiness`, `Restaurant`, `Dentist`, `HairSalon`, `Store`) con los datos reales.

## Qué es real y qué no

- Los negocios, nombres, direcciones, precios y productos de las demos son **ficticios** (se indica en la barra superior de cada demo).
- Los botones de WhatsApp, pedidos, reservas y formularios **funcionan**: abren WhatsApp con el mensaje armado hacia el número del estudio, marcado como demo.
- No hay pagos en línea, inventario ni reservas con disponibilidad real: el pedido/reserva se confirma por WhatsApp. Pasarelas de pago, stock o calendario sincronizado se cotizan aparte (ver `src/config/pricing.ts`).
