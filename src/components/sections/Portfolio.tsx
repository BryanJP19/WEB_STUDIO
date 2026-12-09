import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import { ProjectCard } from '@/components/business'
import type { Project } from '@/types'
import './sections.css'

export function Portfolio({ projects, basePath = '/portafolio', ...section }: Omit<SectionWrapperProps, 'children'> & { projects: Project[]; basePath?: string }) {
  return (
    <SectionWrapper {...section}>
      <ul role="list" className="portfolio-grid">
        {projects.map((p, i) => (
          <li key={p.slug} style={{ display: 'grid' }}>
            <ProjectCard name={p.name} type={p.type} summary={p.summary} image={p.image} imageWidth={p.imageWidth} imageHeight={p.imageHeight}
              to={`${basePath}/${p.slug}`} liveUrl={p.url} stack={p.stack} priority={i === 0} featured={i === 0 && projects.length % 2 === 1} />
          </li>
        ))}
      </ul>
    </SectionWrapper>
  )
}
