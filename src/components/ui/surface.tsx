import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

/** Карточка: белая плоскость на сером. Рамки нет — её отделяет сам фон. */
export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`rounded-card bg-surface p-4 ${className}`}>{children}</div>
}

/**
 * Список: одна карточка на все строки, между ними волосяная линия.
 *
 * Раньше у каждой строки была своя рамка с радиусом, и экран из восьми
 * упражнений состоял в основном из рамок.
 */
export function List({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-card bg-surface">
      {children}
    </div>
  )
}

/** Строка, на которую нажимают: ссылка, раскрытие или выбор в листе. */
export const rowStyles =
  'flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors duration-75 ' +
  '-outline-offset-2 active:bg-sunken'

/** Строка-ссылка: название, подпись под ним и значение справа. */
export function ListLink({
  href,
  title,
  subtitle,
  value,
}: {
  href: string
  title: ReactNode
  subtitle?: ReactNode
  value?: ReactNode
}) {
  return (
    <Link href={href} className={rowStyles}>
      <RowText title={title} subtitle={subtitle} />
      {value != null && (
        <span className="shrink-0 text-caption text-muted tabular-nums">{value}</span>
      )}
      <Icon name="chevron" className="-mr-1 size-4 text-muted" />
    </Link>
  )
}

/**
 * Название и подпись внутри строки. Название важнее ровной высоты: до двух строк.
 *
 * full — без обрезки вовсе: там, где из похожих строк выбирают одну, отличие
 * часто стоит в конце.
 */
export function RowText({
  title,
  subtitle,
  full = false,
}: {
  title: ReactNode
  subtitle?: ReactNode
  full?: boolean
}) {
  return (
    <span className="min-w-0 flex-1">
      <span className={`text-body font-medium ${full ? 'block text-pretty' : 'line-clamp-2'}`}>
        {title}
      </span>
      {subtitle && (
        <span className={`block text-caption text-muted ${full ? '' : 'truncate'}`}>
          {subtitle}
        </span>
      )}
    </span>
  )
}

/** Пустое место: чего нет и что с этим делать. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-card bg-surface p-4 text-body text-muted">{children}</p>
}

/** Врезка, которую нельзя пропустить. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-control bg-warning-soft px-3 py-2.5 text-caption text-ink">
      {children}
    </p>
  )
}
