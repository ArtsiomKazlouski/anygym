import type { Logged } from '@/components/item-row'
import type { ItemPlan } from '@/lib/session/plan'

/** Подписи частей плана. Подводка и работа — разные числа, и видно, где граница. */
const GROUP_LABEL = { warmup: 'Разминка', ramp: 'Подводка', working: 'Работа' } as const

/** План подходов: что сделано, что сейчас и что впереди. */
export function PlanStrip({ plan, logged }: { plan: ItemPlan; logged: Logged[] }) {
  // Подряд идущие подходы одной роли — одна группа со своей подписью.
  const groups: { role: keyof typeof GROUP_LABEL; from: number; to: number }[] = []
  plan.planned.forEach((s, i) => {
    const last = groups[groups.length - 1]
    if (last?.role === s.role) last.to = i + 1
    else groups.push({ role: s.role, from: i, to: i + 1 })
  })

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-3">
      {groups.map((g) => (
        <div key={g.from} className="flex flex-col gap-1.5">
          <span className="text-caption font-medium text-muted">
            {GROUP_LABEL[g.role]}
            {g.role === 'working' && ` по ${plan.repMax}`}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {plan.planned.slice(g.from, g.to).map((s, k) => {
              const i = g.from + k
              const actual = logged[i]
              const state = actual ? 'done' : i === logged.length ? 'now' : 'next'

              // Сделанный подход показывает факт. Запланированный — только вес:
              // повторы у всех подходов одни и те же, и цель уже написана
              // в подписи, повторять её в каждой плашке нечего.
              return (
                <span
                  key={i}
                  className={
                    'rounded-chip px-2 py-1 text-body font-medium tabular-nums ' +
                    (state === 'done'
                      ? 'bg-success-soft text-success'
                      : state === 'now'
                        ? 'bg-accent text-on-accent'
                        : 'bg-sunken text-muted')
                  }
                >
                  {actual ? `${actual.weight}×${actual.reps}` : s.weight.weight}
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
