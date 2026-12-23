import { useId, type ComponentProps, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

/**
 * Поля формы.
 *
 * Поле всегда во всю ширину, а ширину задаёт обёртка. Дописывать w-32 к полю
 * с w-full бесполезно: Tailwind конфликты не разрешает, побеждает тот класс,
 * что ниже в собранном CSS.
 */
export const CONTROL =
  'block w-full rounded-control border border-line-strong bg-surface text-ink ' +
  'transition-colors duration-75 focus-visible:border-accent focus-visible:outline-offset-0'
export const NORMAL = 'h-12 text-control'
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

/**
 * Поле, значение которого выбирают в отдельном листе. Выглядит как Select,
 * но в две строки и без обрезки.
 *
 * Не внутри Field: label вокруг кнопки заменил бы её текст своим, и вслух
 * читалось бы «Упражнение» без самого упражнения.
 */
export function ChoiceButton({
  label,
  placeholder,
  value,
  onClick,
}: {
  label: string
  placeholder: string
  value: { title: string; subtitle?: string } | null
  onClick: () => void
}) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={`${id}-label`} className="text-caption font-medium text-muted">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={onClick}
        className={`${CONTROL} active:bg-sunken`}
      >
        <span className="flex min-h-12 items-center gap-3 px-3 py-2 text-left">
          <span id={`${id}-value`} className="min-w-0 flex-1">
            {value ? (
              <>
                <span className="block text-control text-pretty">{value.title}</span>
                {value.subtitle && (
                  <span className="block text-caption text-muted">{value.subtitle}</span>
                )}
              </>
            ) : (
              <span className="text-control text-muted">{placeholder}</span>
            )}
          </span>
          <Icon name="down" className="size-4 text-muted" />
        </span>
      </button>
    </div>
  )
}

/** Форма: один шаг между полями на всё приложение. */
export const formStyles = 'flex flex-col gap-4'
