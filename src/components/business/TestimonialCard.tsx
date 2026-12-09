import { Quote } from 'lucide-react'
import './business.css'

export function TestimonialCard({ quote, author, role }: { quote: string; author: string; role?: string }) {
  return (
    <figure className="testimonial-card">
      <Quote size={28} aria-hidden="true" className="testimonial-card__icon" />
      <blockquote><p>{quote}</p></blockquote>
      <figcaption><strong>{author}</strong>{role && <span>{role}</span>}</figcaption>
    </figure>
  )
}
