import { site } from '@/config/site'
import { absoluteUrl } from './head'
import type { FAQItem } from '@/types'

/** Datos estructurados Schema.org reutilizables */
export const organizationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  '@id': `${site.url}/#organization`,
  name: site.name,
  url: site.url,
  description: site.description,
  image: absoluteUrl(site.ogImage),
  logo: absoluteUrl('/favicon.svg'),
  telephone: `+${site.whatsapp}`,
  ...(site.email ? { email: site.email } : {}),
  areaServed: { '@type': 'Country', name: site.country },
  availableLanguage: 'es',
  priceRange: 'RD$4,500 - RD$25,000',
  currenciesAccepted: 'DOP',
  sameAs: site.socials.map((s) => s.url),
  contactPoint: { '@type': 'ContactPoint', telephone: `+${site.whatsapp}`, contactType: 'sales', availableLanguage: 'es' },
})

export const websiteSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${site.url}/#website`,
  name: site.name,
  url: site.url,
  inLanguage: 'es-DO',
  publisher: { '@id': `${site.url}/#organization` },
})

export const faqSchema = (faqs: FAQItem[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
})

export const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
})

export const serviceSchema = (s: { name: string; description: string; path: string; price?: number }) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: s.name,
  description: s.description,
  url: absoluteUrl(s.path),
  provider: { '@id': `${site.url}/#organization` },
  areaServed: { '@type': 'Country', name: site.country },
  ...(s.price ? { offers: { '@type': 'Offer', priceCurrency: 'DOP', price: s.price, description: 'Precio de referencia desde' } } : {}),
})

export const creativeWorkSchema = (p: { name: string; description: string; path: string; url: string; image: string }) => ({
  '@context': 'https://schema.org',
  '@type': 'CreativeWork',
  name: p.name,
  description: p.description,
  url: absoluteUrl(p.path),
  image: absoluteUrl(p.image),
  sameAs: p.url,
  creator: { '@id': `${site.url}/#organization` },
})
