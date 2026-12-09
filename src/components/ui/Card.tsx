import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'
import './ui.css'

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'article' | 'div' | 'section' | 'li'
  interactive?: boolean
  highlight?: boolean
  padding?: 'sm' | 'md' | 'lg'
  children: ReactNode
}

export function Card({ as: Tag = 'article', interactive, highlight, padding = 'md', className, children, ...rest }: CardProps) {
  return (
    <Tag className={cn('card', `card--pad-${padding}`, interactive && 'card--interactive', highlight && 'card--highlight', className)} {...rest}>
      {children}
    </Tag>
  )
}
