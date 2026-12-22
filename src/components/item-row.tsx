import type { setLogs } from '@/db/schema'
import { SubmitButton } from '@/components/submit-button'
import { Icon } from '@/components/ui/icon'
import { focusItem, removeSessionItem } from '@/lib/session/actions'

export type Logged = typeof setLogs.$inferSelect

export type Row = {
  item: {
    id: string
    status: 'pending' | 'active' | 'done' | 'deferred' | 'skipped'
    targetSets: number
    repMin: number
    repMax: number
    exerciseId: string | null
    equipmentModelId: string | null
    extraSets: number
    deferredCount: number
  }
  templateItem: { note: string | null } | null
  exercise: { id: string; name: string } | null
  model: { id: string; name: string } | null
}

export const titleOf = (row: Row) => row.exercise?.name ?? 'Упражнение удалено'

/** Состояние пункта значком: список читается сверху вниз, не вчитываясь в подписи. */
function StatusMark({ status, started }: { status: Row['item']['status']; started: boolean }) {
  const base = 'flex size-6 shrink-0 items-center justify-center rounded-full '
  if (status === 'done')
    return (
      <span className={base + 'bg-success-soft text-success'}>
        <Icon name="check" className="size-4" />
      </span>
    )
  if (status === 'deferred')
    return (
      <span className={base + 'bg-warning-soft text-warning'}>
        <Icon name="clock" className="size-4" />
      </span>
    )
  if (status === 'skipped')
    return (
      <span className={base + 'bg-sunken text-muted'}>
        <Icon name="close" className="size-4" />
      </span>
    )
  return (
    <span className={base + 'border-2 ' + (started ? 'border-accent' : 'border-line-strong')} />
  )
}

/** Любое упражнение, кроме текущего: строка списка. */
export function ItemRow({ row, logged }: { row: Row; logged: Logged[] }) {
  const { item } = row
  const closed = item.status === 'done' || item.status === 'skipped'

  return (
    <div className="flex items-center">
      {/* Вся строка — переход к упражнению: порядок в зале не совпадает
          с планом, и к любому пункту нужно уметь перейти тапом. */}
      <form action={focusItem} className="min-w-0 flex-1">
        <input type="hidden" name="itemId" value={item.id} />
        <SubmitButton
          variant="bare"
          className="flex min-h-14 w-full items-center gap-3 rounded-control px-4 py-2.5 text-left -outline-offset-2 active:bg-sunken"
        >
          <StatusMark status={item.status} started={logged.length > 0} />
          <span className="min-w-0 flex-1">
            <span
              className={`line-clamp-2 text-body font-medium ${closed ? 'text-muted' : ''}`}
            >
              {titleOf(row)}
            </span>
            <span className="block truncate text-caption text-muted">
              {item.status === 'done' && `Сделано, подходов ${logged.length}`}
              {item.status === 'skipped' && 'Пропущено'}
              {item.status === 'deferred' &&
                `Занято${logged.length ? `, подходов ${logged.length}` : ''}`}
              {(item.status === 'pending' || item.status === 'active') &&
                (logged.length > 0
                  ? `Начато, подходов ${logged.length}`
                  : `${item.targetSets} подх. × ${item.repMax}`)}
            </span>
          </span>
        </SubmitButton>
      </form>
      {/*
        Убрать можно только пока ничего не записано: у начатого
        упражнения есть подходы, и удаление молча стёрло бы их.
        Незаконченные пункты закроются сами при завершении тренировки.
      */}
      {logged.length === 0 && item.status !== 'done' && (
        <form action={removeSessionItem} className="shrink-0 pr-1">
          <input type="hidden" name="itemId" value={item.id} />
          <SubmitButton variant="ghost" size="icon" aria-label={`Убрать: ${titleOf(row)}`}>
            <Icon name="close" />
          </SubmitButton>
        </form>
      )}
    </div>
  )
}
