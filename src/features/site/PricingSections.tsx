import { Pricing } from '@/components/sections'
import { Button } from '@/components/ui'
import { CurrencySelect } from '@/components/business'
import { useCurrency } from '@/context/CurrencyContext'
import { maintenancePlans, packages, pricingDisclaimer } from '@/config/pricing'
import { waLink } from '@/services/whatsapp'

/** Paquetes de inversión (precios desde config/pricing.ts) */
export function PackagesSection({ id = 'precios', only, tone = 'alt' }: { id?: string; only?: string[]; tone?: 'light' | 'dark' | 'alt' }) {
  const { currency, format, live } = useCurrency()
  const list = only?.length ? packages.filter((p) => only.includes(p.id)) : packages
  return (
    <Pricing
      id={id}
      tone={tone}
      eyebrow="Planes y precios"
      title="Paquetes claros, en pesos dominicanos"
      lead="Elige un punto de partida. Si tu proyecto necesita algo distinto, el cotizador calcula un estimado con las funciones que elijas."
      toolbar={
        <>
          <CurrencySelect id={`${id}-currency`} />
          {currency !== 'DOP' && <p className="text-muted text-sm" role="status">Montos aproximados en {currency}{live ? '' : ' (tasa de referencia: no se pudo obtener la del día)'}. El precio final se acuerda en RD$.</p>}
        </>
      }
      plans={list.map((p) => ({
        id: p.id,
        name: p.name,
        summary: p.summary,
        pricePrefix: p.priceMax ? 'Desde' : undefined,
        price: format(p.price),
        badge: p.popular ? 'Más elegido' : undefined,
        highlight: p.popular,
        features: p.features,
        limitations: p.limitations,
        meta: [
          { label: 'Ideal para', value: p.idealFor },
          { label: 'Entrega estimada', value: p.delivery },
          ...(p.priceMax ? [{ label: 'Rango habitual', value: `${format(p.price)} – ${format(p.priceMax)}` }] : []),
        ],
        actions: (
          <>
            <Button href={waLink(`Hola Bryan, me interesa el paquete ${p.name} para mi negocio.`)} data-origen={`paquete-${p.id}`} variant={p.popular ? 'primary' : 'secondary'} block>Pedir por WhatsApp</Button>
            <Button to={`/solicitar-cotizacion?paquete=${p.id}`} variant="ghost" block>Personalizar en el cotizador</Button>
          </>
        ),
      }))}
      note={<p>{pricingDisclaimer}</p>}
    />
  )
}

export function MaintenanceSection({ id = 'mantenimiento', tone = 'dark' }: { id?: string; tone?: 'light' | 'dark' | 'alt' }) {
  const { format } = useCurrency()
  return (
    <Pricing
      id={id}
      tone={tone}
      eyebrow="Mantenimiento web"
      title="Tu web al día por una cuota mensual"
      lead="Respaldos, seguridad y cambios de contenido sin preocuparte. Sin permanencia mínima."
      plans={maintenancePlans.map((m) => ({
        id: m.id,
        name: m.name,
        summary: m.summary,
        pricePrefix: m.from ? 'Desde' : undefined,
        price: format(m.price),
        period: '/mes',
        badge: m.popular ? 'Recomendado' : undefined,
        highlight: m.popular,
        features: m.features,
        actions: <Button href={waLink(`Hola Bryan, me interesa el plan de mantenimiento ${m.name}.`)} data-origen={`mantenimiento-${m.id}`} variant={m.popular ? 'primary' : 'secondary'} block>Contratar plan</Button>,
      }))}
      note={<p>El mantenimiento no incluye nuevas funcionalidades ni la renovación del dominio u otros servicios externos.</p>}
    />
  )
}
