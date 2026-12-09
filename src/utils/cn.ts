/** Une clases CSS ignorando valores vacíos: cn('btn', active && 'is-active') */
export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')
