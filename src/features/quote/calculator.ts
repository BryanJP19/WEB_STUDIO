import {
  addons, estimateSpread, maintenancePlans, projectTypes, unitPrices,
  type AddonId, type HostingOption, type ProjectTypeId,
} from '@/config/pricing'
import { formatDOP } from '@/utils/format'

export interface QuoteInput {
  projectType: ProjectTypeId
  pages: number
  sections: number
  addons: AddonId[]
  hosting: HostingOption
  maintenance: string // id del plan o 'none'
}

export interface QuoteLine {
  label: string
  /** null = requiere evaluación / coste externo; 0 = incluido */
  amount: number | null
  note?: string
}

export interface QuoteResult {
  lines: QuoteLine[]
  subtotal: number
  min: number
  max: number
  /** El precio base es un mínimo orientativo (tiendas, sistemas, automatización) */
  baseIsMinimum: boolean
  /** Funciones cuyo precio se define tras evaluar el alcance */
  toReview: string[]
  /** Costes que se pagan a terceros */
  external: string[]
  monthly: { name: string; price: number; from?: boolean } | null
}

const roundTo = (n: number, step = 500) => Math.round(n / step) * step

/** Calcula el presupuesto preliminar a partir de las reglas de config/pricing.ts */
export function calculateQuote(input: QuoteInput): QuoteResult {
  const type = projectTypes.find((t) => t.id === input.projectType)
  if (!type) throw new Error(`Tipo de proyecto desconocido: ${input.projectType}`)

  const lines: QuoteLine[] = [{ label: `${type.label} (base)`, amount: type.base, note: type.baseIsMinimum ? 'Precio mínimo orientativo' : undefined }]
  const pages = Math.max(0, Math.floor(input.pages || 0))
  const sections = Math.max(0, Math.floor(input.sections || 0))

  const extraPages = Math.max(0, pages - type.includedPages)
  if (extraPages > 0) lines.push({ label: `${extraPages} página(s) adicional(es)`, amount: extraPages * unitPrices.extraPage, note: `${type.includedPages} incluidas` })
  const extraSections = Math.max(0, sections - type.includedSections)
  if (extraSections > 0) lines.push({ label: `${extraSections} sección(es) adicional(es)`, amount: extraSections * unitPrices.extraSection, note: `${type.includedSections} incluidas` })

  const toReview: string[] = []
  for (const id of new Set(input.addons)) {
    const rule = addons.find((a) => a.id === id)
    if (!rule) continue
    if (rule.includedIn?.includes(type.id)) lines.push({ label: rule.label, amount: 0, note: 'Incluido en el tipo de proyecto' })
    else if (rule.kind === 'custom') { lines.push({ label: rule.label, amount: null, note: 'Requiere evaluación' }); toReview.push(rule.label) }
    else lines.push({ label: rule.label, amount: rule.amount })
  }

  const external: string[] = []
  if (input.hosting === 'need') external.push('Dominio y alojamiento (se pagan al proveedor; te asesoramos para elegir)')
  if (input.addons.includes('payments')) external.push('Comisiones de la pasarela de pagos')

  const subtotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0)
  const plan = maintenancePlans.find((m) => m.id === input.maintenance)

  return {
    lines,
    subtotal,
    min: subtotal,
    max: roundTo(subtotal * (1 + estimateSpread)),
    baseIsMinimum: Boolean(type.baseIsMinimum),
    toReview,
    external,
    monthly: plan ? { name: plan.name, price: plan.price, from: plan.from } : null,
  }
}

export const formatRange = (r: QuoteResult) => `${formatDOP(r.min)} – ${formatDOP(r.max)}`
