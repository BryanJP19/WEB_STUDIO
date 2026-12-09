# Sistema de diseño

Identidad: **paleta original de la marca — azul marino oscuro + cian (degradado `#0284c7 → #38bdf8`) + grises pizarra**, tipografía **Plus Jakarta Sans** (autoalojada). Todo vive en `src/styles/tokens.css`.

> Historial: en la versión 2.0 se probó una paleta negro + naranja; a petición del propietario se restauró la paleta azul marino + cian que tenía el sitio antes de la actualización (mismos valores: `#0b1120`, `#1e293b`, `#0ea5e9`, `#38bdf8`, `#f8fafc`, `#94a3b8`).

## Color

| Token | Oscuro (por defecto) | Claro (`.theme-light`) | Uso |
|---|---|---|---|
| `--color-bg` | navy-950 `#0b1120` | slate-50 | Fondo de página/sección |
| `--color-surface` / `-2` / `-3` | navy-900 / 850 / 800 (`#1e293b`) | blanco / slate-100 / 200 | Tarjetas, campos, hover |
| `--color-text` | `#f8fafc` | navy-950 | Texto principal |
| `--color-text-muted` / `-subtle` | slate-400 `#94a3b8` / slate-500 | `#475569` / `#64748b` | Secundario / terciario |
| `--color-accent` | sky-500 `#0ea5e9` | sky-700 `#0369a1` | Enlaces, acentos |
| `--gradient-accent` | `#0284c7 → #38bdf8` | sky-700 sólido | Botón principal y franja CTA |
| `--color-on-accent` | `#04121f` | blanco | Texto sobre el acento |
| `--color-success/danger/warning/info` | verde/rojo/ámbar/azul | — | Estados |

Todo el sitio público usa el tema oscuro, como antes de la actualización; las secciones alternas (`tone="alt"`) usan un azul marino algo más claro. El tema claro (`tone="light"`) queda disponible en `SectionWrapper` con el cian oscurecido a sky-700 para cumplir contraste AA.

Las plantillas sectoriales (`/plantillas/*`) tienen paletas propias a propósito: son demos para otros negocios, no la marca del estudio.

## Tipografía

Pesos 400, 500, 700 y 800 (solo alfabeto latino). Escala fluida con `clamp()`: `--text-xs` … `--text-4xl`. Títulos con `letter-spacing` negativo; cuerpo 1rem/1.6.

## Espacio, radios y sombras

- Espacios: `--space-1` (4 px) … `--space-24` (96 px).
- Contenedor: `--container` 1180 px; `--container-narrow` 760 px.
- Radios: `--radius-sm` 8, `--radius` 12, `--radius-lg` 18, `--radius-xl` 28, `--radius-full`.
- Sombras: `--shadow-sm`, `--shadow`, `--shadow-lg`.

## Capas CSS

`@layer reset, base, components, utilities` (declaradas en `base.css`, que se importa antes que la app). Los componentes escriben en `components`; las plantillas son CSS sin capa con variables propias, por eso pueden sobrescribir el tema dentro de `.tpl-<id>`.

## Movimiento y accesibilidad

- Transiciones cortas (150–250 ms) solo en `transform`/`opacity`/colores; desactivadas con `prefers-reduced-motion`.
- Foco visible (`--color-focus`), objetivos táctiles ≥ 40 px, enlace «Saltar al contenido».
- Verificado con axe-core (WCAG 2 A/AA): sin incidencias en páginas públicas, plantillas y panel.

## Plantillas

Cada plantilla define su propio tema sobrescribiendo los tokens dentro de su raíz (ver `docs/PLANTILLAS.md`): corporativa (marino + dorado, serif), dental (turquesa claro, redondeada), restaurante (oscuro cálido, serif itálica), barbería (negro + lima, condensada), tienda (claro minimalista, verde botella).
