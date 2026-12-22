import type { Logged } from '@/components/item-row'
import { SubmitButton } from '@/components/submit-button'
import { Icon } from '@/components/ui/icon'
import { deleteSet } from '@/lib/session/actions'
import { unitsLabel } from '@/lib/units'

const ROLE_LABEL = {
  warmup: 'разминка',
  ramp: 'подводящий',
  working: 'рабочий',
} as const

const FEEDBACK_LABEL = {
  easy: 'легко',
  on_target: 'в точку',
  limit: 'на пределе',
  failed: 'не добил',
} as const

/**
 * Промежуток между записями подходов.
 *
 * Метка времени ставится в момент записи, то есть в конце подхода — значит
 * в промежуток входит и отдых, и сам следующий подход. Поэтому подпись
 * говорит «между подходами», а не «отдых»: приложение не должно называть
 * величину точнее, чем умеет её измерить.
 */
function gapLabel(prev: Date, next: Date): string | null {
  const sec = Math.round((next.getTime() - prev.getTime()) / 1000)
  if (sec < 5 || sec > 60 * 60) return null
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s} с`
}

/** Записанные подходы: проверить себя и стереть ошибочный. */
export function LoggedSets({ logged }: { logged: Logged[] }) {
  return (
    <div className="border-t border-line pt-3">
      <h3 className="text-caption font-medium text-muted">Записано</h3>
      <ol className="flex flex-col">
        {logged.map((s, i) => {
          const gap = i > 0 ? gapLabel(logged[i - 1].loggedAt, s.loggedAt) : null
          return (
            <li key={s.id} className="flex min-h-11 items-center gap-3">
              <span className="w-28 shrink-0 text-body font-medium tabular-nums">
                {s.weight} {unitsLabel(s.units)} × {s.reps}
              </span>
              <span className="min-w-0 flex-1 text-caption text-muted">
                {s.kind === 'working' && s.feedback
                  ? FEEDBACK_LABEL[s.feedback]
                  : ROLE_LABEL[s.kind]}
                {s.kind === 'ramp' && s.feedback === 'limit' && ', тяжелее, чем ждал'}
                {gap && `, через ${gap}`}
                {s.painZone && (
                  <span className="font-medium text-danger">, боль: {s.painZone}</span>
                )}
              </span>
              <form action={deleteSet} className="-mr-3">
                <input type="hidden" name="setId" value={s.id} />
                <SubmitButton
                  variant="ghost"
                  size="icon"
                  aria-label={`Удалить подход ${s.weight} × ${s.reps}`}
                >
                  <Icon name="trash" />
                </SubmitButton>
              </form>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
