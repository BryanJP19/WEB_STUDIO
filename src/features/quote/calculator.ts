import {
  addons, estimateSpread, maintenancePlans, projectTypes, unitPrices,
  type AddonId, type HostingOption, type ProjectTypeId,
} from '@/config/pricing'
import { formatDOP } from '@/utils/format'
import { calculateWith, type PricingRules, type QuoteInput, type QuoteResult } from './engine'

export type { QuoteInput, QuoteLine, QuoteResult } from './engine'

/** Reglas de config/pricing.ts en el formato del motor compartido */
export const pricingRules: PricingRules = { projectTypes, addons, unitPrices, maintenancePlans, estimateSpread }

/** Calcula el presupuesto preliminar a partir de las reglas de config/pricing.ts */
export function calculateQuote(input: QuoteInput & { projectType: ProjectTypeId; addons: AddonId[]; hosting: HostingOption }): QuoteResult {
  return calculateWith(pricingRules, input)
}

export const formatRange = (r: QuoteResult) => `${formatDOP(r.min)} – ${formatDOP(r.max)}`
