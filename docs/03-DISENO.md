# Sistema de diseño

Identidad: **negro cálido + naranja + neutros piedra**, tipografía **Plus Jakarta Sans** (autoalojada). Todo vive en `src/styles/tokens.css`.

## Color

| Token | Oscuro (por defecto) | Claro (`.theme-light`) | Uso |
|---|---|---|---|
| `--color-bg` | `#0a0a0b` | stone-50 | Fondo de página/sección |
| `--color-surface` / `-2` / `-3` | ink-900 / 850 / 800 | blanco / stone-100 / 200 | Tarjetas, campos, hover |
| `--color-text` | `#f5f4f2` | ink-950 | Texto principal |
| `--color-text-muted` / `-subtle` | stone-400 / 500 | `#57534e` / `#78716c` | Secundario / terciario |
| `--color-accent` | orange-500 `#f97316` | orange-700 `#c2410c` | CTA, enlaces, acentos |
| `--color-on-accent` | ink-950 | blanco | Texto sobre el acento |
| `--color-success/danger/warning/info` | verde/rojo/ámbar/azul | — | Estados |

En secciones claras el naranja pasa a orange-700 para cumplir contraste AA (≥ 4.5:1) con texto naranja y con texto blanco sobre botón naranja. Las secciones claras se activan con `tone="light"` en `SectionWrapper`.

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
