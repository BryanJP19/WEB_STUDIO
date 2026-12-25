import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Info, Send } from 'lucide-react'
import { Button, Checkbox, Input, Select, Textarea } from '@/components/ui'
import { WhatsAppIcon } from '@/components/business'
import { addons, businessTypes, hostingOptions, maintenancePlans, projectTypes, type ProjectTypeId } from '@/config/pricing'
import { site } from '@/config/site'
import { submitLead, newRequestId, type LeadResult } from '@/services/leads'
import { trackEvent } from '@/services/analytics'
import { waLink } from '@/services/whatsapp'
import { formatDOP } from '@/utils/format'
import { cn } from '@/utils/cn'
import { calculateQuote, type QuoteResult } from './calculator'
import { quoteSchema, type QuoteFormData, type QuoteFormInput } from './schema'
import { buildQuoteWhatsApp } from './summary'
import './quote.css'

/** Desglose en vivo del presupuesto */
function QuoteSummary({ result }: { result: QuoteResult | null }) {
  if (!result) return <p className="text-muted">Elige el tipo de proyecto para ver el estimado.</p>
  return (
    <div className="quote-summary__inner">
      <p className="quote-summary__label">Estimado preliminar</p>
      {/* key: si un traductor del navegador altera el texto, React igual redibuja el total correcto */}
      <div aria-live="polite">
        <p key={`${result.min}-${result.max}-${result.baseIsMinimum}`} className="quote-summary__total">
          {result.baseIsMinimum && <small>desde </small>}{formatDOP(result.min)}<span> – {formatDOP(result.max)}</span>
        </p>
      </div>
      <ul role="list" className="quote-lines">
        {result.lines.map((l) => (
          <li key={l.label}>
            <span>{l.label}{l.note && <small>{l.note}</small>}</span>
            <strong>{l.amount === null ? 'A evaluar' : l.amount === 0 ? 'Incluido' : formatDOP(l.amount)}</strong>
          </li>
        ))}
      </ul>
      {result.monthly && <p className="quote-monthly">+ Mantenimiento {result.monthly.name}: {result.monthly.from ? 'desde ' : ''}{formatDOP(result.monthly.price)}/mes</p>}
      {result.toReview.length > 0 && <p className="quote-warn"><Info size={16} aria-hidden="true" /> {result.toReview.join(', ')}: el precio se define tras revisar el alcance.</p>}
      {result.external.length > 0 && <ul role="list" className="quote-external">{result.external.map((e) => <li key={e}>Coste externo: {e}</li>)}</ul>}
      <p className="quote-disclaimer">Precio <strong>estimado y no vinculante</strong>. El precio final se confirma en una cotización por escrito.</p>
    </div>
  )
}

const packageToType: Record<string, ProjectTypeId> = { starter: 'landing', business: 'corporate', premium: 'corporate' }
const serviceToType: Record<string, ProjectTypeId> = { 'landing-pages': 'landing', 'paginas-corporativas': 'corporate', 'tiendas-online': 'ecommerce', 'sistemas-web': 'webapp', automatizacion: 'automation' }

function defaultsFor(pkg: string | null, svc: string | null): QuoteFormInput {
  const type: ProjectTypeId = (svc && serviceToType[svc]) || (pkg && packageToType[pkg]) || 'corporate'
  const rule = projectTypes.find((t) => t.id === type)!
  return {
    projectType: type, businessType: undefined as unknown as QuoteFormInput['businessType'], pages: rule.includedPages, sections: rule.includedSections,
    addons: pkg === 'premium' ? ['admin'] : [], hosting: 'need', maintenance: svc === 'mantenimiento-web' ? 'business' : 'none',
    description: '', name: '', email: '', phone: '', consent: undefined as unknown as true, website: '',
  }
}

export function QuoteCalculator({ initialPackage, initialService }: { initialPackage?: string | null; initialService?: string | null }) {
  const [requestId] = useState(newRequestId)
  const [sent, setSent] = useState<{ data: QuoteFormData; result: QuoteResult; lead: LeadResult } | null>(null)
  const { register, handleSubmit, control, setValue, reset, formState: { errors, isSubmitting } } = useForm<QuoteFormInput, unknown, QuoteFormData>({
    resolver: zodResolver(quoteSchema),
    defaultValues: defaultsFor(null, null),
  })
  // El HTML prerenderizado usa los valores por defecto; los de la URL se aplican tras montar
  useEffect(() => {
    if (initialPackage || initialService) reset(defaultsFor(initialPackage ?? null, initialService ?? null))
  }, [initialPackage, initialService, reset])

  const watched = useWatch({ control })
  const result = useMemo(() => {
    const parsed = quoteSchema.pick({ projectType: true, pages: true, sections: true, addons: true, hosting: true, maintenance: true }).safeParse(watched)
    return parsed.success ? calculateQuote(parsed.data) : null
  }, [watched])

  const onTypeChange = (id: ProjectTypeId) => {
    const t = projectTypes.find((x) => x.id === id)
    if (t) { setValue('pages', t.includedPages); setValue('sections', t.includedSections) }
  }

  const onSubmit = async (data: QuoteFormData) => {
    const r = calculateQuote(data)
    if (data.website) { setSent({ data, result: r, lead: { stored: false, reason: 'not-configured' } }); return }
    trackEvent('Cotizador', { tipo: data.projectType })
    const lead = await submitLead({
      source: 'cotizador', request_id: requestId, name: data.name, email: data.email, phone: data.phone,
      business_type: data.businessType, message: data.description || undefined, estimate_min: r.min, estimate_max: r.max,
      payload: { projectType: data.projectType, pages: data.pages, sections: data.sections, addons: data.addons, hosting: data.hosting, maintenance: data.maintenance, lines: r.lines, toReview: r.toReview },
    })
    setSent({ data, result: r, lead })
  }

  if (sent) {
    const { data, result: r, lead } = sent
    return (
      <div className="quote-done" role="status">
        <CheckCircle2 size={44} aria-hidden="true" />
        <h2>{lead.stored ? 'Solicitud recibida' : 'Tu estimado está listo'}</h2>
        <p className="quote-done__range">{r.baseIsMinimum && 'Desde '}{formatDOP(r.min)} – {formatDOP(r.max)}</p>
        {lead.stored
          ? <p>Registramos tu solicitud y te contactaremos para confirmar el alcance. Para agilizar, puedes enviarnos el resumen por WhatsApp.</p>
          : <p>Envíanos el resumen por WhatsApp para recibir tu cotización formal{lead.reason === 'error' ? ' (no pudimos registrar la solicitud en nuestro sistema)' : ''}.</p>}
        <a className="btn btn--whatsapp btn--lg" href={waLink(buildQuoteWhatsApp(data, r), site.whatsapp)} target="_blank" rel="noopener noreferrer" data-origen="cotizador">
          <WhatsAppIcon size={20} /> <span>Enviar resumen por WhatsApp</span>
        </a>
        <Link to="/" className="text-link">Volver al inicio</Link>
      </div>
    )
  }

  const selectedAddons = watched.addons ?? []
  const currentType = watched.projectType

  return (
    <form className="quote" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="quote__form">
        <fieldset className="quote-step">
          <legend><span>1</span> Tu proyecto</legend>
          <div className="choice-grid" role="radiogroup" aria-label="Tipo de proyecto">
            {projectTypes.map((t) => (
              <label key={t.id} className={cn('choice', currentType === t.id && 'is-checked')}>
                <input type="radio" value={t.id} {...register('projectType', { onChange: (e) => onTypeChange(e.target.value) })} />
                <strong>{t.label}</strong>
                <small>{t.description}</small>
                <em>{t.baseIsMinimum ? 'desde ' : ''}{formatDOP(t.base)}</em>
              </label>
            ))}
          </div>
          {errors.projectType && <p className="field__error" role="alert">{errors.projectType.message}</p>}
          <div className="form-grid">
            <Select label="Tipo de negocio" required options={[...businessTypes]} placeholder="Selecciona…" {...register('businessType')} error={errors.businessType?.message} />
            <div className="form-grid form-grid--pair">
              <Input label="Páginas" type="number" min={0} max={50} inputMode="numeric" {...register('pages')} error={errors.pages?.message} hint="Inicio, Servicios…" />
              <Input label="Secciones" type="number" min={0} max={150} inputMode="numeric" {...register('sections')} error={errors.sections?.message} hint="Bloques en total" />
            </div>
          </div>
        </fieldset>

        <fieldset className="quote-step">
          <legend><span>2</span> Funcionalidades</legend>
          <div className="addon-grid">
            {addons.map((a) => {
              const included = currentType ? a.includedIn?.includes(currentType as ProjectTypeId) : false
              return (
                <Checkbox key={a.id} value={a.id} {...register('addons')}
                  label={<>{a.label} <em className="addon-price">{included ? 'Incluido' : a.kind === 'custom' ? 'A evaluar' : `+${formatDOP(a.amount)}`}</em></>}
                  description={a.description} className={cn('addon', selectedAddons.includes(a.id) && 'is-checked')} />
              )
            })}
          </div>
        </fieldset>

        <fieldset className="quote-step">
          <legend><span>3</span> Publicación y mantenimiento</legend>
          <div className="form-grid">
            <Select label="Dominio y alojamiento" options={hostingOptions.map((h) => ({ value: h.id, label: h.label }))} {...register('hosting')} />
            <Select label="Mantenimiento mensual" options={[{ value: 'none', label: 'No por ahora' }, ...maintenancePlans.map((m) => ({ value: m.id, label: `${m.name} · ${m.from ? 'desde ' : ''}${formatDOP(m.price)}/mes` }))]} {...register('maintenance')} />
            <Textarea className="form-grid__full" label="Descripción adicional" rows={4} hint="Opcional: referencias, plazos, ideas" {...register('description')} error={errors.description?.message} />
          </div>
        </fieldset>

        <fieldset className="quote-step">
          <legend><span>4</span> Tus datos</legend>
          <div className="form-grid">
            <Input label="Nombre" required autoComplete="name" {...register('name')} error={errors.name?.message} />
            <Input label="Correo electrónico" required type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
            <Input label="Teléfono / WhatsApp" required type="tel" inputMode="tel" autoComplete="tel" placeholder="809 555 1234" {...register('phone')} error={errors.phone?.message} />
            <div className="hp" aria-hidden="true"><label>No llenar<input tabIndex={-1} autoComplete="off" {...register('website')} /></label></div>
            <Checkbox className="form-grid__full" label={<>Acepto la <Link to="/politica-de-privacidad" target="_blank">política de privacidad</Link></>} {...register('consent')} error={errors.consent?.message} />
          </div>
        </fieldset>
      </div>

      <aside className="quote-summary" aria-label="Resumen del presupuesto">
        <QuoteSummary result={result} />
        <Button type="submit" size="lg" block loading={isSubmitting} iconRight={<Send size={18} />}>Solicitar cotización</Button>
        {Object.keys(errors).length > 0 && <p className="field__error" role="alert">Revisa los campos marcados.</p>}
      </aside>
    </form>
  )
}
