import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { SectionWrapper, type SectionWrapperProps } from '@/components/layout'
import './sections.css'

export interface ContactChannel { icon: LucideIcon; label: string; value: string; href?: string }

export function Contact({ channels, form, aside, ...section }: Omit<SectionWrapperProps, 'children'> & { channels: ContactChannel[]; form: ReactNode; aside?: ReactNode }) {
  return (
    <SectionWrapper {...section}>
      <div className="contact">
        <div className="contact__info">
          <ul role="list" className="contact__channels">
            {channels.map((c) => (
              <li key={c.label}>
                <span className="contact__icon"><c.icon size={20} aria-hidden="true" /></span>
                <span>
                  <small>{c.label}</small>
                  {c.href ? <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">{c.value}</a> : <strong>{c.value}</strong>}
                </span>
              </li>
            ))}
          </ul>
          {aside}
        </div>
        <div className="contact__form">{form}</div>
      </div>
    </SectionWrapper>
  )
}
