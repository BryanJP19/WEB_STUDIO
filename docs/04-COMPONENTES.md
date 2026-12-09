# Biblioteca de componentes

Todos los componentes son TypeScript, reciben el contenido por props (no contienen datos del negocio) y usan los tokens de diseño. Importa desde el barrel de cada carpeta:

```tsx
import { Button, Modal, Input } from '@/components/ui'
import { SectionWrapper, Breadcrumbs } from '@/components/layout'
import { Hero, Services, FAQ } from '@/components/sections'
import { ServiceCard, WhatsAppButton } from '@/components/business'
import { ContactForm, BookingForm } from '@/components/business/forms' // arrastran zod + react-hook-form
```

## UI (`src/components/ui`)

| Componente | Props principales | Notas |
|---|---|---|
| `Button` | `variant` (primary, secondary, ghost, outline, whatsapp, danger), `size` (sm, md, lg), `block`, `loading`, `iconLeft/Right`; `to` = enlace interno, `href` = externo | Polimórfico: `<button>`, `<Link>` o `<a>` |
| `Card` | `as`, `interactive`, `highlight`, `padding` | |
| `Badge` | `tone` (neutral, accent, success, warning, danger, info) | |
| `Modal` | `open`, `onClose`, `title`, `description`, `footer`, `size`, `className` | Portal, foco atrapado, Escape, bloqueo de scroll, devuelve el foco |
| `Input`, `Textarea`, `Select`, `Checkbox` | `label`, `error`, `hint`, `required`; `Select`: `options`, `placeholder` | `forwardRef` (compatibles con react-hook-form), `aria-invalid`/`aria-describedby` |
| `Accordion` | `items: {id, title, content}[]`, `multiple`, `headingLevel` | El contenido cerrado sigue en el HTML (SEO) |
| `Tabs` | `items: {id, label, content}[]`, `label`, `value/onChange` | Teclado: flechas, Inicio, Fin |
| `Tooltip` | `text`, `children` | Por foco y hover |
| `Loader`, `Spinner`, `Skeleton` | `label`, `fullscreen`; `lines`, `height` | `role="status"` |
| `ToastProvider` / `useToast()` | `show(mensaje, 'success' \| 'error' \| 'info')` | Región `aria-live` |
| `Pagination` | `page`, `pageCount`, `onChange` | |
| `EmptyState`, `ErrorState` | `title`, `description`, `action` / `message`, `onRetry` | |

## Layout (`src/components/layout`)

| Componente | Props |
|---|---|
| `PageLayout` | `header`, `footer`, `floating`, `children` (incluye «Saltar al contenido» y `<main id="contenido">`) |
| `Navbar` | `brand`, `items: NavItem[]` (con submenús), `cta` |
| `MobileMenu` | `id`, `open`, `items`, `onClose`, `cta` |
| `Footer` | `brand`, `description`, `columns`, `contact`, `bottom`, `copyright` |
| `Container` | `narrow` |
| `SectionWrapper` | `id`, `eyebrow`, `title`, `lead`, `tone` (dark, light, alt), `align`, `narrow`, `actions`, `headingLevel` |
| `PageHeader` | `title`, `lead`, `eyebrow`, `breadcrumbs`, `actions` |
| `Breadcrumbs` | `items: {name, path}[]` (con JSON-LD aparte en `seo/schema.ts`) |
| `Logo` | `name`, `accent`, `to` |

## Secciones (`src/components/sections`)

Todas aceptan además las props de `SectionWrapper` (título, tono, id…).

| Sección | Props propias |
|---|---|
| `Hero` | `eyebrow`, `title`, `lead`, `actions`, `highlights`, `media` |
| `About` | `paragraphs`, `points`, `media`, `footer` |
| `Services` | `items` (para `ServiceCard`) |
| `Features` | `items`, `numbered` |
| `Gallery` | `items: {src?, alt, caption?, color?}[]` |
| `Portfolio` | `projects`, `basePath` |
| `Testimonials` | `items` — **no se muestra si está vacío** |
| `Pricing` | `plans` (para `PriceCard`), `toolbar`, `note` |
| `FAQ` | `items: {question, answer}[]` |
| `Contact` | `channels`, `form`, `aside` |
| `CTA` | `title`, `text`, `actions`, `id` |
| `Statistics` | `items`, `label` — úsala solo con cifras reales |

## Negocio (`src/components/business`)

| Componente | Props |
|---|---|
| `ServiceCard` | `icon`, `title`, `text`, `to`, `linkLabel`, `tags` |
| `ProjectCard` | `name`, `type`, `summary`, `image`, `imageWidth/Height`, `to`, `liveUrl`, `stack`, `priority`, `featured` |
| `PriceCard` | `name`, `price`, `pricePrefix`, `period`, `summary`, `features`, `limitations`, `meta`, `highlight`, `badge`, `actions` |
| `ProductCard` | `name`, `price`, `category`, `image`, `swatch`, `badge`, `onAdd`, `addLabel` |
| `TestimonialCard` | `quote`, `author`, `role` |
| `WhatsAppButton` | `phone`, `message`, `label`, `origin` (analítica), `variant` (floating, inline) |
| `ContactForm` | `whatsappPhone`, `whatsappIntro`, `topics`, `onLead(data, requestId)`, `origin` |
| `BookingForm` | `services`, `slots`, `whatsappPhone`, `businessName`, `serviceLabel`, `submitLabel`, `closedDays`, `partySize` |
| `QuoteCalculator` (`features/quote`) | `initialPackage`, `initialService`; reglas en `src/config/pricing.ts` |
| `CurrencySelect` | Selector RD$/US$/€ (tasas de open.er-api.com con caché de 12 h; si falla, tasas de respaldo) |
| `FormPlaceholder` | `height`, `label` — reserva espacio mientras carga un formulario |
| `ClientOnly` (`components/ClientOnly.tsx`) | `fallback` — renderiza solo en el navegador |

### Ejemplo

```tsx
<SectionWrapper id="precios" eyebrow="Precios" title="Paquetes" tone="light">
  <div className="pricing__grid">
    <PriceCard name="Starter" price="RD$4,500" features={['1 página', 'WhatsApp']} actions={<Button to="/solicitar-cotizacion">Cotizar</Button>} />
  </div>
</SectionWrapper>
```
