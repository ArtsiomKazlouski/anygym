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
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors duration-75 -outline-offset-2 active:bg-sunken"
    >
      <RowText title={title} subtitle={subtitle} />
      {value != null && (
        <span className="shrink-0 text-caption text-muted tabular-nums">{value}</span>
      )}
      <Icon name="chevron" className="-mr-1 size-4 text-muted" />
    </Link>
  )
}

/** Название и подпись внутри строки. Название важнее ровной высоты: до двух строк. */
export function RowText({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 text-body font-medium">{title}</span>
      {subtitle && <span className="block truncate text-caption text-muted">{subtitle}</span>}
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
