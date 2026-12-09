import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'
import './layout.css'

export function Container({ narrow, className, children }: { narrow?: boolean; className?: string; children: ReactNode }) {
  return <div className={cn('container', narrow && 'container--narrow', className)}>{children}</div>
}
