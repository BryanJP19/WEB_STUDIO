import { MessageCircle, Zap, Smartphone } from 'lucide-react'
import { projects } from '@/data/projects'
import './home.css'

// React 18 solo reconoce el atributo en minúsculas
const highPriority = { fetchpriority: 'high' } as Record<string, string>

/** Composición visual del hero con capturas REALES del portafolio */
export function HeroVisual() {
  const [main, second] = projects
  if (!main) return null
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="hero-visual__window hero-visual__window--back">
        <span className="browser-bar"><i /><i /><i /></span>
        {second && <img src={second.image.replace('.webp', '-640.webp')} width={640} height={304} alt="" decoding="async" />}
      </div>
      <div className="hero-visual__window">
        <span className="browser-bar"><i /><i /><i /><em>{new URL(main.url).host}</em></span>
        <img src={main.image.replace('.webp', '-640.webp')} srcSet={`${main.image.replace('.webp', '-640.webp')} 640w, ${main.image} 1200w`} sizes="(min-width: 1024px) 520px, 90vw" width={640} height={304} alt="" {...highPriority} decoding="async" />
      </div>
      <div className="hero-chip hero-chip--1"><MessageCircle size={16} /> Contacto directo por WhatsApp</div>
      <div className="hero-chip hero-chip--2"><Zap size={16} /> Carga rápido con datos móviles</div>
      <div className="hero-chip hero-chip--3"><Smartphone size={16} /> Diseño para celular</div>
    </div>
  )
}
