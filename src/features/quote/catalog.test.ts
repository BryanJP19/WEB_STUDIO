/**
 * El asistente de ventas (Edge Function ai-chat) usa una copia del catálogo en
 * supabase/functions/_shared/catalog.ts, porque Deno no lee los alias de Vite.
 * Esta prueba falla si la copia no coincide con config/pricing.ts.
 * Para regenerarla: UPDATE_AI_CATALOG=1 npx vitest run src/features/quote/catalog.test.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addons, businessTypes, estimateSpread, hostingOptions, maintenancePlans, packages, pricingDisclaimer, projectTypes, unitPrices } from '@/config/pricing'
import { calculateWith } from './engine'
import { calculateQuote } from './calculator'
import { catalog } from '../../../supabase/functions/_shared/catalog'

const file = 'supabase/functions/_shared/catalog.ts'
const expected = {
  packages, maintenancePlans, projectTypes, addons, unitPrices, estimateSpread, hostingOptions, businessTypes, pricingDisclaimer,
}
const render = () => `// GENERADO desde src/config/pricing.ts: no editar a mano.\n// Regenerar: UPDATE_AI_CATALOG=1 npx vitest run src/features/quote/catalog.test.ts\nexport const catalog = ${JSON.stringify(expected, null, 2)}\n`

describe('catálogo del asistente de ventas', () => {
  it('coincide con config/pricing.ts', () => {
    if (process.env.UPDATE_AI_CATALOG) writeFileSync(file, render())
    expect(readFileSync(file, 'utf8')).toBe(render())
  })
  it('el motor con el catálogo da los mismos totales que el cotizador', () => {
    const cases = [
      { projectType: 'landing', pages: 1, sections: 4, addons: [], hosting: 'have', maintenance: 'none' },
      { projectType: 'corporate', pages: 8, sections: 20, addons: ['booking', 'payments'], hosting: 'need', maintenance: 'business' },
      { projectType: 'ecommerce', pages: 6, sections: 10, addons: ['store', 'catalog', 'admin'], hosting: 'unsure', maintenance: 'premium' },
      { projectType: 'webapp', pages: 12, sections: 30, addons: ['admin', 'integrations', 'automations'], hosting: 'need', maintenance: 'essential' },
    ] as const
    for (const c of cases) {
      const input = { ...c, addons: [...c.addons] }
      expect(calculateWith(catalog, input)).toEqual(calculateQuote(input))
    }
  })
})
