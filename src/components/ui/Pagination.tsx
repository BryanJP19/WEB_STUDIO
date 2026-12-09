import { ChevronLeft, ChevronRight } from 'lucide-react'
import './ui.css'

export function Pagination({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (page: number) => void }) {
  if (pageCount <= 1) return null
  return (
    <nav className="pagination" aria-label="Paginación">
      <button type="button" className="icon-btn" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Página anterior"><ChevronLeft size={18} /></button>
      <span aria-live="polite">Página {page} de {pageCount}</span>
      <button type="button" className="icon-btn" disabled={page >= pageCount} onClick={() => onChange(page + 1)} aria-label="Página siguiente"><ChevronRight size={18} /></button>
    </nav>
  )
}
