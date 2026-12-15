import { describe, expect, it } from 'vitest'
import { prerenderPaths } from './paths'
import { services } from '@/data/services'
import { projects } from '@/data/projects'
import { templates, templateComponents } from '@/features/templates/registry'
import { sectors } from '@/data/content'

describe('rutas y datos', () => {
  it('prerenderiza las rutas pedidas sin duplicados', () => {
    for (const p of ['/', '/servicios', '/servicios/paginas-corporativas', '/servicios/landing-pages', '/servicios/tiendas-online', '/servicios/sistemas-web',
      '/servicios/mantenimiento-web', '/servicios/automatizacion', '/portafolio', '/portafolio/jp-art-design', '/portafolio/dj-casper',
      '/portafolio/clinica-dental-mely-santos', '/portafolio/desamparados-tours', '/nosotros', '/contacto', '/solicitar-cotizacion', '/politica-de-privacidad', '/terminos-y-condiciones']) {
      expect(prerenderPaths).toContain(p)
    }
    expect(new Set(prerenderPaths).size).toBe(prerenderPaths.length)
  })
  it('slugs válidos y únicos', () => {
    for (const list of [services, projects]) {
      const slugs = list.map((x) => x.slug)
      expect(new Set(slugs).size).toBe(slugs.length)
      slugs.forEach((s) => expect(s).toMatch(/^[a-z0-9-]+$/))
    }
  })
  it('cada plantilla tiene componente y los sectores apuntan a plantillas existentes', () => {
    for (const t of templates) expect(templateComponents[t.id]).toBeDefined()
    const ids = templates.map((t) => t.id as string)
    for (const s of sectors) if (s.templateId) expect(ids).toContain(s.templateId)
  })
})
