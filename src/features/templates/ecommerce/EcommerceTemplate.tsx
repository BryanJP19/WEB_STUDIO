import { useMemo, useState } from 'react'
import { Minus, Plus, Search, ShieldCheck, ShoppingCart, Trash2, Truck, RefreshCw } from 'lucide-react'
import { Accordion, Button, EmptyState, Modal } from '@/components/ui'
import { ProductCard, WhatsAppButton, WhatsAppIcon } from '@/components/business'
import { waLink, waMessage } from '@/services/whatsapp'
import { formatDOP } from '@/utils/format'
import { isOn } from '../shared'
import { TemplateFooter } from '../TemplateFooter'
import { ecommerceDemo, type EcommerceConfig } from './config'
import '../templates-base.css'
import './ecommerce.css'

const trustIcons = [ShieldCheck, Truck, RefreshCw]

/** Plantilla de tienda: catálogo filtrable, carrito y pedido por WhatsApp */
export default function EcommerceTemplate({ config = ecommerceDemo }: { config?: EcommerceConfig }) {
  const { business: b, sections } = config
  const categories = useMemo(() => ['Todo', ...new Set(config.products.map((p) => p.category))], [config.products])
  const [cat, setCat] = useState('Todo')
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(false)

  const q = query.trim().toLowerCase()
  const shown = config.products.filter((p) => (cat === 'Todo' || p.category === cat) && (!q || p.name.toLowerCase().includes(q)))
  const items = config.products.filter((p) => cart[p.id])
  const count = items.reduce((s, p) => s + (cart[p.id] ?? 0), 0)
  const subtotal = items.reduce((s, p) => s + p.price * (cart[p.id] ?? 0), 0)
  const { flat, freeFrom } = config.shipping
  const shipping = !count ? 0 : freeFrom && subtotal >= freeFrom ? 0 : flat
  const total = subtotal + shipping

  const setQty = (id: string, n: number) => setCart((c) => {
    const next = { ...c, [id]: Math.max(0, Math.min(50, n)) }
    if (!next[id]) delete next[id]
    return next
  })

  const orderMsg = waMessage(`[Demo plantilla Ecommerce] Hola ${b.name}, quiero hacer este pedido:`, [
    ...items.map((p) => [`${cart[p.id]} × ${p.name}`, formatDOP(p.price * (cart[p.id] ?? 0))] as [string, string]),
    ['Subtotal', formatDOP(subtotal)],
    ['Envío (referencia)', shipping ? formatDOP(shipping) : 'Gratis'],
    ['Total estimado', formatDOP(total)],
  ])

  return (
    <div className="tpl tpl-shop">
      <aside aria-label="Promoción"><p className="tpl-shop__promo">{config.hero.promo}</p></aside>
      <header className="tpl-nav tpl-shop__nav">
        <div className="tpl-container tpl-nav__inner">
          <a href="#inicio" className="tpl-shop__brand">{b.name}</a>
          <nav className="tpl-nav__links" aria-label="Secciones">
            {isOn(sections, 'catalog') && <a href="#catalogo">Catálogo</a>}
            {isOn(sections, 'faq') && <a href="#ayuda">Ayuda</a>}
          </nav>
          <button type="button" className="tpl-shop__cart-btn" onClick={() => setOpen(true)} aria-label={`Abrir carrito, ${count} productos`}>
            <ShoppingCart size={20} aria-hidden="true" />
            {count > 0 && <span className="tpl-shop__count" aria-hidden="true">{count}</span>}
          </button>
        </div>
      </header>

      <main>
        <section id="inicio" className="tpl-shop__hero">
          <div className="tpl-container tpl-shop__hero-grid">
            <div>
              <p className="tpl-shop__eyebrow">{b.tagline}</p>
              <h1>{config.hero.title}</h1>
              <p className="tpl-shop__lead">{config.hero.text}</p>
              {isOn(sections, 'catalog') && <a href="#catalogo" className="tpl-shop__btn">Ver productos</a>}
            </div>
            <div className="tpl-shop__hero-art" aria-hidden="true">
              {config.products.slice(0, 4).map((p) => <span key={p.id} style={{ background: p.swatch }} />)}
            </div>
          </div>
        </section>

        {isOn(sections, 'categories') && (
          <section className="tpl-shop__cats" aria-label="Categorías">
            <div className="tpl-container">
              <ul>
                {categories.slice(1).map((c) => (
                  <li key={c}><a href="#catalogo" onClick={() => setCat(c)}>{c}<span>{config.products.filter((p) => p.category === c).length} productos</span></a></li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'catalog') && (
          <section id="catalogo" className="tpl-section">
            <div className="tpl-container">
              <div className="tpl-shop__toolbar">
                <h2>Catálogo</h2>
                <label className="tpl-shop__search">
                  <Search size={18} aria-hidden="true" />
                  <span className="sr-only">Buscar productos</span>
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar…" maxLength={60} />
                </label>
              </div>
              <div className="tpl-shop__filters" role="group" aria-label="Filtrar por categoría">
                {categories.map((c) => (
                  <button key={c} type="button" aria-pressed={cat === c} className={cat === c ? 'is-active' : undefined} onClick={() => setCat(c)}>{c}</button>
                ))}
              </div>
              <p className="sr-only" aria-live="polite">{shown.length} productos</p>
              {shown.length ? (
                <div className="tpl-shop__grid">
                  {shown.map((p) => (
                    <ProductCard key={p.id} name={p.name} category={p.category} price={formatDOP(p.price)} swatch={p.swatch} badge={p.badge} image={p.image}
                      onAdd={() => setQty(p.id, (cart[p.id] ?? 0) + 1)} addLabel="Añadir al carrito" />
                  ))}
                </div>
              ) : (
                <EmptyState title="Sin resultados" description="Prueba con otra palabra o categoría." action={<Button variant="outline" onClick={() => { setQuery(''); setCat('Todo') }}>Ver todo</Button>} />
              )}
            </div>
          </section>
        )}

        {isOn(sections, 'trust') && (
          <section className="tpl-shop__trust" aria-label="Garantías">
            <div className="tpl-container">
              <ul>
                {config.trust.map((t, i) => {
                  const Icon = trustIcons[i % trustIcons.length]!
                  return <li key={t.title}><Icon size={26} aria-hidden="true" /><div><h3>{t.title}</h3><p>{t.text}</p></div></li>
                })}
              </ul>
            </div>
          </section>
        )}

        {isOn(sections, 'faq') && (
          <section id="ayuda" className="tpl-section">
            <div className="tpl-container tpl-shop__faq">
              <h2>Preguntas frecuentes</h2>
              <Accordion items={config.faqs.map((f, i) => ({ id: `e${i}`, title: f.question, content: <p>{f.answer}</p> }))} />
            </div>
          </section>
        )}
      </main>

      {count > 0 && !open && (
        <button type="button" className="tpl-shop__float" onClick={() => setOpen(true)}>
          <ShoppingCart size={18} aria-hidden="true" /> Ver carrito ({count}) · {formatDOP(subtotal)}
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Tu carrito" className="tpl-shop-theme">
        {items.length === 0 ? (
          <EmptyState title="Tu carrito está vacío" description="Añade productos desde el catálogo." />
        ) : (
          <div className="tpl-shop__cart">
            <ul>
              {items.map((p) => (
                <li key={p.id}>
                  <span className="tpl-shop__thumb" style={{ background: p.swatch }} aria-hidden="true" />
                  <div><strong>{p.name}</strong><span>{formatDOP(p.price)}</span></div>
                  <span className="tpl-shop__qty" role="group" aria-label={`Cantidad de ${p.name}`}>
                    <button type="button" onClick={() => setQty(p.id, (cart[p.id] ?? 0) - 1)} aria-label={`Restar ${p.name}`}><Minus size={14} /></button>
                    <output>{cart[p.id]}</output>
                    <button type="button" onClick={() => setQty(p.id, (cart[p.id] ?? 0) + 1)} aria-label={`Sumar ${p.name}`}><Plus size={14} /></button>
                  </span>
                  <button type="button" className="tpl-shop__remove" onClick={() => setQty(p.id, 0)} aria-label={`Quitar ${p.name}`}><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
            <dl>
              <div><dt>Subtotal</dt><dd>{formatDOP(subtotal)}</dd></div>
              <div><dt>Envío</dt><dd>{shipping ? formatDOP(shipping) : 'Gratis'}</dd></div>
              <div className="is-total"><dt>Total estimado</dt><dd>{formatDOP(total)}</dd></div>
            </dl>
            <a className="btn btn--whatsapp btn--block btn--lg" href={waLink(orderMsg, b.whatsapp)} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={20} /> <span>Confirmar por WhatsApp</span>
            </a>
            <p className="tpl-shop__note">{config.shipping.note}</p>
          </div>
        )}
      </Modal>

      <TemplateFooter business={b} className="tpl-shop__footer" />
      {count === 0 && <WhatsAppButton phone={b.whatsapp} message={`[Demo plantilla Ecommerce] Hola ${b.name}, tengo una pregunta`} origin="demo-ecommerce" />}
    </div>
  )
}
