import Link from 'next/link'
import type { ReactNode } from 'react'
import { AppNav, type SectionHref } from '@/components/app-nav'
import { Icon } from '@/components/ui/icon'

/**
 * Каркас экрана: ширина, поля и шаг между блоками заданы здесь один раз.
 *
 * nav — раздел, подсвеченный в нижней панели. Без него панели нет: на экране
 * тренировки она отнимала бы место и собирала случайные нажатия.
 */
export function Page({ nav, children }: { nav?: SectionHref; children: ReactNode }) {
  return (
    <>
      <main
        className={
          'mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] ' +
          (nav
            ? 'pb-[calc(env(safe-area-inset-bottom,0px)+6rem)]'
            : 'pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]')
        }
      >
        {children}
      </main>
      {nav && <AppNav current={nav} />}
    </>
  )
}

/** Шапка экрана: откуда пришёл, где находишься и что здесь можно сделать. */
export function PageHeader({
  title,
  description,
  back,
  action,
}: {
  title: string
  description?: ReactNode
  back?: { href: string; label: string }
  action?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-1">
      {(back || action) && (
        <div className="flex min-h-11 items-center justify-between gap-3">
          {back && (
            <Link
              href={back.href}
              className="-ml-2 flex min-h-11 min-w-0 items-center gap-1 rounded-control pr-3 pl-1 text-body font-medium text-accent transition duration-75 active:scale-[0.97] active:bg-accent-soft"
            >
              <Icon name="back" />
              <span className="truncate">{back.label}</span>
            </Link>
          )}
          {action}
        </div>
      )}
      <h1 className="text-headline font-bold text-balance">{title}</h1>
      {description && <p className="text-body text-muted">{description}</p>}
    </header>
  )
}

/** Блок экрана с заголовком. Пояснение — одной фразой, длинное уходит в HintMore. */
export function Section({
  title,
  description,
  children,
}: {
  title?: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      {title && (
        <div className="flex flex-col gap-1">
          <h2 className="text-title font-semibold">{title}</h2>
          {description && <p className="text-caption text-muted">{description}</p>}
        </div>
      )}
      {children}
    </section>
  )
}
