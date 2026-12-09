import type { LucideIcon } from 'lucide-react'

export interface SiteConfig {
  name: string
  shortName: string
  legalName: string
  tagline: string
  description: string
  url: string
  locale: string
  language: string
  country: string
  currency: 'DOP'
  whatsapp: string
  phoneDisplay: string
  email: string
  socials: { label: string; url: string }[]
  ogImage: string
  owner: string
}

export interface Package {
  id: string
  name: string
  price: number
  priceMax?: number
  /** Texto corto bajo el nombre */
  summary: string
  idealFor: string
  delivery: string
  features: string[]
  limitations: string[]
  popular?: boolean
}

export interface MaintenancePlan {
  id: string
  name: string
  price: number
  /** true = "desde" */
  from?: boolean
  summary: string
  features: string[]
  popular?: boolean
}

export interface FAQItem {
  q: string
  a: string
}

export interface ServiceDetail {
  slug: string
  name: string
  shortName: string
  icon: LucideIcon
  summary: string
  seoTitle: string
  seoDescription: string
  headline: string
  intro: string
  benefits: { title: string; text: string }[]
  includes: string[]
  idealFor: string[]
  notIncluded: string[]
  /** Texto de precio de referencia (de la configuración de precios) */
  priceNote: string
  relatedPackageIds: string[]
  faqs: FAQItem[]
}

export interface Project {
  slug: string
  name: string
  type: string
  sector: string
  summary: string
  description: string[]
  features: string[]
  stack: string[]
  url: string
  repo?: string
  image: string
  imageWidth: number
  imageHeight: number
  serviceSlug: string
}

export interface Sector {
  id: string
  name: string
  icon: LucideIcon
  text: string
  needs: string[]
  serviceSlug: string
  templateId?: string
}

export interface Testimonial {
  quote: string
  author: string
  role: string
  projectSlug?: string
}

export interface NavItem {
  label: string
  to: string
  children?: { label: string; to: string; description?: string }[]
}
