/**
 * Вид кнопки. Отдельно от SubmitButton, чтобы так же могла выглядеть ссылка.
 *
 * primary   — главное действие; на экране или в форме такая одна
 * secondary — действие рядом с главным
 * tonal     — равноправные ответы, из которых надо выбрать один
 * ghost     — необязательное: отложить, убрать, переставить
 * danger    — удаляет или прячет насовсем
 * bare      — без вида вообще: кнопкой служит строка или картинка
 */
const VARIANTS = {
  primary: 'bg-accent text-on-accent font-semibold active:bg-accent-strong',
  secondary: 'border border-line-strong bg-surface text-ink font-medium active:bg-sunken',
  tonal: 'bg-accent-soft text-accent font-semibold',
  ghost: 'text-muted font-medium hover:text-ink active:bg-sunken',
  danger: 'text-danger font-medium active:bg-danger-soft',
  bare: '',
} as const

/** Ниже 44px кнопок нет: в зале по ним попадают мокрым пальцем. */
const SIZES = {
  md: 'min-h-12 rounded-control px-4 text-control',
  sm: 'min-h-11 rounded-control px-3 text-body',
  icon: 'size-11 rounded-control',
} as const

export type ButtonVariant = keyof typeof VARIANTS
export type ButtonSize = keyof typeof SIZES

export function buttonStyles({
  variant = 'primary',
  size = 'md',
}: { variant?: ButtonVariant; size?: ButtonSize } = {}): string {
  if (variant === 'bare') return ''
  return `inline-flex items-center justify-center gap-2 ${SIZES[size]} ${VARIANTS[variant]}`
}
