import Link from 'next/link'
import { Icon, type IconName } from '@/components/ui/icon'

/**
 * Нижняя панель, а не выдвижное меню: разделов четыре, все помещаются.
 * Шторка добавила бы жест и состояние, не давая взамен ничего.
 *
 * Внизу — потому что телефон в зале держат одной рукой, и до верхнего края
 * большой палец не достаёт.
 */
const SECTIONS = [
  { href: '/', label: 'Тренировки', icon: 'calendar' },
  { href: '/templates', label: 'Планы', icon: 'plan' },
  { href: '/exercises', label: 'Упражнения', icon: 'dumbbell' },
  { href: '/gyms', label: 'Залы', icon: 'pin' },
] as const satisfies readonly { href: string; label: string; icon: IconName }[]

export type SectionHref = (typeof SECTIONS)[number]['href']

export function AppNav({ current }: { current: SectionHref }) {
  return (
    <nav
      aria-label="Разделы"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 px-1">
        {SECTIONS.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            aria-current={s.href === current ? 'page' : undefined}
            className={
              'flex h-16 flex-col items-center justify-center gap-0.5 rounded-control text-caption transition duration-75 -outline-offset-2 active:scale-95 ' +
              (s.href === current ? 'font-semibold text-accent' : 'font-medium text-muted')
            }
          >
            <Icon name={s.icon} className="size-6" />
            {s.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
