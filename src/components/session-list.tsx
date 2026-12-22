import Link from 'next/link'
import { Icon } from '@/components/ui/icon'
import { ListLink } from '@/components/ui/surface'

type Row = {
  id: string
  startedAt: Date
  endedAt: Date | null
  gymName: string
  templateName: string | null
  sets: number
}

const dayFormat = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

function setsLabel(row: Row) {
  return `${row.sets} ${plural(row.sets, 'подход', 'подхода', 'подходов')}`
}

/**
 * Последняя тренировка. Идущая залита цветом: вернуться в неё — то, ради чего
 * приложение открывают посреди зала. Законченная — обычная карточка.
 */
export function LatestSession({ row }: { row: Row }) {
  const live = row.endedAt == null
  const where = [row.gymName, row.templateName].filter(Boolean).join(', ')

  return (
    <Link
      href={`/session/${row.id}`}
      className={
        'flex items-center gap-3 rounded-card p-4 transition duration-75 active:scale-[0.98] ' +
        (live
          ? 'bg-accent text-on-accent active:bg-accent-strong'
          : 'bg-surface active:bg-sunken')
      }
    >
      <span className="min-w-0 flex-1">
        <span className="block text-title font-semibold">
          {live ? 'Продолжить тренировку' : 'Последняя тренировка'}
        </span>
        <span className={'block text-caption ' + (live ? '' : 'text-muted')}>{where}</span>
        <span className={'block text-caption tabular-nums ' + (live ? '' : 'text-muted')}>
          {dayFormat.format(row.startedAt)}, {setsLabel(row)}
        </span>
      </span>
      <Icon name="chevron" />
    </Link>
  )
}

/**
 * Дата, под ней место, справа объём. В одну строку это не помещалось:
 * название зала обрезалось на первом же слове.
 */
export function SessionRow({ row }: { row: Row }) {
  const where = [row.gymName, row.templateName].filter(Boolean).join(', ')

  return (
    <ListLink
      href={`/session/${row.id}`}
      title={<span className="tabular-nums">{dayFormat.format(row.startedAt)}</span>}
      subtitle={
        row.endedAt == null ? (
          <>
            <span className="font-medium text-warning">Не завершена</span>, {where}
          </>
        ) : (
          where
        )
      }
      value={setsLabel(row)}
    />
  )
}
