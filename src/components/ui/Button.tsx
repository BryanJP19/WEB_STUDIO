import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'
import { Spinner } from './Loader'
import './ui.css'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'whatsapp' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface BaseProps {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  loading?: boolean
  iconLeft?: ReactNode
  iconRight?: ReactNode
  className?: string
  children?: ReactNode
}

type AsButton = BaseProps & ButtonHTMLAttributes<HTMLButtonElement> & { to?: undefined; href?: undefined }
type AsLink = BaseProps & { to: string; href?: undefined; onClick?: () => void; 'aria-label'?: string }
type AsAnchor = BaseProps & {
  href: string
  to?: undefined
  external?: boolean
  onClick?: () => void
  'aria-label'?: string
  'data-origen'?: string
}
export type ButtonProps = AsButton | AsLink | AsAnchor

/** Botón polimórfico: `to` = enlace interno, `href` = enlace externo, sin ambos = <button>. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(props, ref) {
  const { variant = 'primary', size = 'md', block, loading, iconLeft, iconRight, className, children, ...rest } = props
  const classes = cn('btn', `btn--${variant}`, `btn--${size}`, block && 'btn--block', loading && 'is-loading', className)
  const content = (
    <>
      {loading ? <Spinner size={16} /> : iconLeft}
      {children && <span>{children}</span>}
      {!loading && iconRight}
    </>
  )
  if ('to' in rest && rest.to !== undefined) {
    const { to, ...linkRest } = rest as AsLink
    return <Link to={to} className={classes} {...linkRest}>{content}</Link>
  }
  if ('href' in rest && rest.href !== undefined) {
    const { href, external = true, ...aRest } = rest as AsAnchor
    return <a href={href} className={classes} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...aRest}>{content}</a>
  }
  const { type = 'button', disabled, ...btnRest } = rest as AsButton
  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...btnRest}>
      {content}
    </button>
  )
})
