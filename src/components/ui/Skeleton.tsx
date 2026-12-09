import type { CSSProperties } from 'react'
import './ui.css'

export function Skeleton({ width = '100%', height = 16, radius, lines = 1, style }: { width?: string | number; height?: string | number; radius?: number; lines?: number; style?: CSSProperties }) {
  return (
    <span className="skeleton-group" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="skeleton" style={{ width: i === lines - 1 && lines > 1 ? '70%' : width, height, borderRadius: radius, ...style }} />
      ))}
    </span>
  )
}
