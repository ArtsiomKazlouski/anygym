import type { setLogs } from '@/db/schema'
import {
  type Prescription,
  type SetPlan,
  type WeightGrid,
  capRamp,
  nextSet,
} from '../engine/index.ts'

type DoneSet = Pick<
  typeof setLogs.$inferSelect,
  'kind' | 'weight' | 'units' | 'weightKg' | 'reps' | 'feedback' | 'painZone'
>

export type RemainingPlan = {
  /** Весь план: сделанное как есть и остаток. Номера совпадают с записями. */
  planned: SetPlan[]
  /** Подход, который нужно сделать прямо сейчас. null = делать нечего. */
  current: SetPlan | null
  upcoming: SetPlan[]
  notes: string[]
}

/**
 * Ступени подводки, до которых ещё не дошли.
 *
 * Условий два, и нужны оба. По одному весу нельзя: 18 вместо 22 вернуло бы
 * ту же 22. По одному номеру тоже: 20 вместо 14 предложило бы спуститься на 18.
 */
function leadLeft(steps: SetPlan[], done: DoneSet[]): SetPlan[] {
  const liftedKg = Math.max(-Infinity, ...done.map((s) => s.weightKg))
  return steps.slice(done.length).filter((s) => s.weight.weightKg > liftedKg + 1e-9)
}

/**
 * Что осталось сделать в упражнении после записанных сегодня подходов.
 *
 * Остаток считается от рабочего веса и меняется только вместе с ним. Меняют
 * его рабочий подход и ответ «Тяжелее, чем ждал» на подводящем. Вес, взятый
 * на подводке, сам по себе не меняет ничего: его часто выбирает зал, а не
 * самочувствие, — нужную гантель просто заняли.
 *
 * Счёт идёт по ролям, а не по номеру подхода: ступени подводки выпадают,
 * и тогда номера в плане и в записях расходятся.
 */
export function remainingPlan(args: {
  prescription: Pick<Prescription, 'sets' | 'preDeloadKg'>
  logged: DoneSet[]
  grid: WeightGrid
  repMin: number
  repMax: number
}): RemainingPlan {
  const { prescription, logged, grid, repMin, repMax } = args
  const notes: string[] = []

  const steps = prescription.sets.filter((s) => s.role !== 'working')
  const working = prescription.sets.filter((s) => s.role === 'working')
  const leadDone = logged.filter((s) => s.kind !== 'working')
  const workingDone = logged.length - leadDone.length

  // Начал работать — подводка закончена, даже если ступени ещё оставались.
  const lead = workingDone > 0 ? [] : leadLeft(steps, leadDone)
  let remaining = [...lead, ...working.slice(workingDone)]

  const done = logged.map((s): SetPlan => ({
    role: s.kind,
    weight: { weight: s.weight, units: s.units, weightKg: s.weightKg },
    reps: [repMin, repMax],
  }))
  const previous = logged.at(-1)

  if (previous?.kind === 'ramp') {
    // Первая из прежнего остатка — та, что сейчас сделана; остальные пропавшие
    // перескочены, и об этом надо сказать: иначе плашка исчезает молча.
    const skipped = leadLeft(steps, leadDone.slice(0, -1))
      .slice(1)
      .filter((s) => !lead.includes(s))
      .map((s) => s.weight.weight)
    if (skipped.length > 0) {
      notes.push(
        `Ты уже поднял ${previous.weight} — ${skipped.length > 1 ? 'ступени' : 'ступень'} ${skipped.join(', ')} пропускаем`,
      )
    }

    if (previous.feedback) {
      const capped = capRamp({
        sets: [...done, ...remaining],
        doneIndex: done.length - 1,
        feedback: previous.feedback,
        grid,
      })
      remaining = capped.remaining
      if (capped.note) notes.push(capped.note)
    }
  } else if (previous?.kind === 'working' && previous.feedback && remaining.length > 0) {
    const nx = nextSet({
      currentKg: previous.weightKg,
      feedback: previous.feedback,
      grid,
      preDeloadKg: prescription.preDeloadKg,
      pain: previous.painZone != null,
      reps: previous.reps,
      repMin,
      repMax,
    })
    if (nx.note) notes.push(nx.note)

    // Рабочий вес сменился — значит сменился у всех оставшихся подходов.
    // После боли предлагаем только один облегчённый: продолжать лучше не надо.
    const rest = nx.action === 'stop_or_reduce' ? remaining.slice(0, 1) : remaining
    remaining = rest.map((s) => ({ ...s, weight: nx.weight }))
  }

  return {
    planned: [...done, ...remaining],
    current: remaining[0] ?? null,
    upcoming: remaining.slice(1),
    notes,
  }
}
