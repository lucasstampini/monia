import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react'

// Controles básicos (identidade monia, família Corrido): 36px de altura, raio de 12px,
// peso 600 nos rótulos e resposta física ao clique. O botão principal é navy (invertido no escuro).

type ButtonVariant = 'default' | 'primary' | 'plain' | 'destructive'
type ButtonSize = 'regular' | 'small'

const buttonVariants: Record<ButtonVariant, string> = {
  default: 'bg-control-bg shadow-control hover:bg-fill-quaternary active:bg-fill-tertiary',
  primary: 'bg-primary text-on-primary shadow-nav hover:opacity-90 active:opacity-85',
  plain: 'text-label-secondary hover:bg-fill-quaternary hover:text-label active:bg-fill-tertiary',
  destructive: 'bg-expense-tint text-expense-ink hover:opacity-90 active:opacity-80'
}

const buttonSizes: Record<ButtonSize, string> = {
  regular: 'h-9 px-4 text-base',
  small: 'h-8 px-3 text-sm'
}

export function Button({
  variant = 'default',
  size = 'regular',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      type="button"
      className={`press no-drag inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-control font-semibold disabled:opacity-40 ${buttonSizes[size]} ${buttonVariants[variant]} ${className}`}
      {...props}
    />
  )
}

/** Botão só com ícone, para toolbars. Sempre com `aria-label`. */
export function IconButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`press no-drag inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-control px-2 text-label-secondary hover:bg-fill-tertiary hover:text-label active:bg-fill-tertiary disabled:opacity-40 ${className}`}
      {...props}
    />
  )
}

const fieldBase =
  'no-drag h-9 rounded-control bg-field-bg text-base shadow-field outline-none transition-[box-shadow,background-color] placeholder:text-label-tertiary hover:bg-fill-tertiary focus:bg-control-bg focus:shadow-[0_0_0_2px_var(--accent)]'

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextField(
  { className = '', ...props },
  ref
) {
  return <input ref={ref} className={`${fieldBase} px-3 ${className}`} {...props} />
})

/** Área de texto com o mesmo visual dos campos. */
export function textAreaClassName(extra = ''): string {
  return `${fieldBase} h-auto px-3 py-2 ${extra}`
}

/** Switch (checkbox por baixo, para acessibilidade e teclado). */
export function Switch({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <label className="no-drag relative inline-flex cursor-default items-center">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span className="h-6 w-10 rounded-full bg-fill-tertiary transition-colors peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-[color-mix(in_srgb,var(--accent)_50%,transparent)]" />
      <span className="absolute left-[3px] top-[3px] size-[18px] rounded-full bg-white shadow-nav transition-transform duration-200 peer-checked:translate-x-4" />
    </label>
  )
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`select-chevron ${fieldBase} pl-3 ${className}`} {...props} />
}
