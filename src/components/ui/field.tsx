import type { ComponentProps, ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

/**
 * Поля формы.
 *
 * Поле всегда во всю ширину, а ширину задаёт обёртка. Дописывать w-32 к полю
 * с w-full бесполезно: Tailwind конфликты не разрешает, побеждает тот класс,
 * что ниже в собранном CSS.
 */
const CONTROL =
  'block w-full rounded-control border border-line-strong bg-surface text-ink ' +
  'transition-colors duration-75 focus-visible:border-accent focus-visible:outline-offset-0'
const NORMAL = 'h-12 text-control'
/** Крупное — вес и повторы во время подхода. */
const FIGURE = 'h-16 text-figure font-semibold tabular-nums'

type Scale = { figure?: boolean }

export function Field({
  label,
  hint,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-caption font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-caption text-muted">{hint}</span>}
    </label>
  )
}

export function Input({ figure, ...rest }: Omit<ComponentProps<'input'>, 'className'> & Scale) {
  return <input {...rest} className={`${CONTROL} px-3 ${figure ? FIGURE : NORMAL}`} />
}

export function Select({
  figure,
  children,
  ...rest
}: Omit<ComponentProps<'select'>, 'className'> & Scale) {
  return (
    <span className="relative block">
      <select
        {...rest}
        className={`${CONTROL} appearance-none truncate pr-9 pl-3 ${figure ? FIGURE : NORMAL}`}
      >
        {children}
      </select>
      <Icon
        name="down"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
      />
    </span>
  )
}

/** Форма: один шаг между полями на всё приложение. */
export const formStyles = 'flex flex-col gap-4'
