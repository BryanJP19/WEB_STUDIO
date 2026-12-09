import { z } from 'zod'
import { addons, businessTypes, hostingOptions, maintenancePlans, projectTypes, type AddonId, type HostingOption, type ProjectTypeId } from '@/config/pricing'
import { emailField, optionalText, phoneField, textField } from '@/utils/validation'

const ids = <T extends string>(list: { id: T }[]) => list.map((x) => x.id) as [T, ...T[]]

export const quoteSchema = z.object({
  projectType: z.enum(ids<ProjectTypeId>(projectTypes), { error: 'Elige el tipo de proyecto' }),
  businessType: z.enum(businessTypes, { error: 'Elige el tipo de negocio' }),
  pages: z.coerce.number<string | number>({ error: 'Escribe un número' }).int('Solo números enteros').min(0, 'Mínimo 0').max(50, 'Para más de 50 páginas, descríbelo abajo'),
  sections: z.coerce.number<string | number>({ error: 'Escribe un número' }).int('Solo números enteros').min(0, 'Mínimo 0').max(150, 'Máximo 150'),
  addons: z.array(z.enum(ids<AddonId>(addons))),
  hosting: z.enum(ids<HostingOption>(hostingOptions)),
  maintenance: z.enum(['none', ...maintenancePlans.map((m) => m.id)] as [string, ...string[]]),
  description: optionalText(1500),
  name: textField('tu nombre', { max: 80 }),
  email: emailField,
  phone: phoneField,
  consent: z.literal(true, { error: 'Debes aceptar la política de privacidad para enviar' }),
  website: z.string().optional(),
})

export type QuoteFormInput = z.input<typeof quoteSchema>
export type QuoteFormData = z.output<typeof quoteSchema>
