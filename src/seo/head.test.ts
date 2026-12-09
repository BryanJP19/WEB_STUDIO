import { describe, expect, it } from 'vitest'
import { buildHead, fullTitle } from './head'
import { site } from '@/config/site'

describe('SEO head', () => {
  it('genera title, canonical absoluto, Open Graph y Twitter', () => {
    const html = buildHead({ title: 'Servicios', description: 'Desc', path: '/servicios/' })
    expect(html).toContain(`<title data-seo>Servicios | ${site.name}</title>`)
    expect(html).toContain(`rel="canonical" href="${site.url}/servicios"`)
    expect(html).toContain('property="og:image"')
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html).toContain('index, follow')
  })
  it('escapa atributos y no permite cerrar el <script> del JSON-LD', () => {
    const html = buildHead({ title: 'A "b" <c>', description: 'x', path: '/', noindex: true, jsonLd: [{ name: '</script><script>alert(1)</script>' }] })
    expect(html).toContain('A &quot;b&quot; &lt;c&gt;')
    expect(html).not.toContain('</script><script>')
    expect(html).toContain('noindex, nofollow')
    expect(html).not.toContain('rel="canonical"')
  })
  it('no duplica la marca en el título', () => {
    expect(fullTitle(site.name)).toBe(site.name)
  })
})
