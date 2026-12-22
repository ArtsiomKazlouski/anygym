import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { equipmentModels, exercises, gymEquipment, setLogs } from '@/db/schema'
import {
  type Prescription,
  type Raise,
  type SetPlan,
  type WeightGrid,
  nextSet,
  prescribe,
  snapKg,
} from '@/lib/engine'
import { MODEL_COLUMNS, photoUrl } from '@/lib/equipment/columns'
import { resolveGrid } from './grid'
import { daysSinceMuscle, lastSessionSets, painRecent, setupFor } from './queries'
import { remainingPlan } from './remaining'

type LoggedRow = typeof setLogs.$inferSelect

export type ItemPlan = {
  grid: WeightGrid
  prescription: Prescription
  repMin: number
  repMax: number
  /**
   * Веса нет ни в истории, ни со слов — первый подход вводится руками.
   * Отличается от «упражнение закончено», где current тоже null.
   */
  manualEntry: boolean
  /** Весь план подходов целиком, включая уже сделанные — для превью. */
  planned: SetPlan[]
  /** Подход, который нужно сделать прямо сейчас. null = делать нечего. */
  current: SetPlan | null
  /** Остаток плана после текущего подхода — чтобы показать, что впереди. */
  upcoming: SetPlan[]
  /** Предложение прибавить на текущем подходе. Решает человек. */
  raise: Raise | null
  /** Модель железки — ссылка на памятку с настройками. */
  modelId: string
  /** Адрес фото железки — свериться, та ли это машина. */
  photoUrl: string | null
  /** Запомненные настройки железки. */
  setup: Record<string, string> | null
  setupNote: string | null
  notes: string[]
}

/**
 * Собирает план подходов для пункта сессии: тянет историю, зовёт движок
 * и накладывает уже записанные сегодня подходы.
 */
export async function buildItemPlan(args: {
  userId: string
  gymId: string
  sessionId: string
  exerciseId: string
  /** На каком исполнении делаем сегодня. Без него считать нечего. */
  equipmentModelId: string
  sets: number
  repMin: number
  repMax: number
  extraSets: number
  logged: LoggedRow[]
}): Promise<ItemPlan | null> {
  const [exercise] = await db
    .select({ ex: exercises, model: MODEL_COLUMNS })
    .from(exercises)
    .innerJoin(equipmentModels, eq(equipmentModels.id, args.equipmentModelId))
    .where(and(eq(exercises.id, args.exerciseId), eq(exercises.userId, args.userId)))
  if (!exercise) return null

  const [instance] = await db
    .select()
    .from(gymEquipment)
    .where(
      and(
        eq(gymEquipment.gymId, args.gymId),
        eq(gymEquipment.equipmentModelId, exercise.model.id),
      ),
    )

  const grid = resolveGrid(exercise.model, instance)

  const [last, days, pain, setup] = await Promise.all([
    lastSessionSets(args.userId, args.exerciseId, args.equipmentModelId, args.sessionId),
    daysSinceMuscle(args.userId, exercise.ex.muscleGroup, args.logged[0]?.loggedAt),
    painRecent(args.userId, args.exerciseId),
    setupFor(args.userId, exercise.model.id, instance?.id),
  ])

  // Подсказка должна называть дату истории: «прошлый раз» про тренировку,
  // которую пропустил, звучит как ошибка движка.
  const historyDay =
    last.at && new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' }).format(last.at)

  const prescription = prescribe({
    grid,
    repMin: args.repMin,
    repMax: args.repMax,
    sets: args.sets,
    extraSets: args.extraSets,
    // Подводка — свойство упражнения. Оттого она и работает у пунктов,
    // добавленных на тренировке на ходу: у них нет строки в плане.
    leadKg: exercise.ex.leadKg ?? undefined,
    leadPercents: exercise.ex.leadPercents ?? undefined,
    lastSessionSets: last.sets,
    daysSinceMuscle: days,
    painRecent: pain,
  })

  const notes = [...prescription.notes]
  if (historyDay && prescription.source !== 'manual') {
    notes.push(`Считаю от записи ${historyDay}`)
  }
  const base = {
    grid,
    modelId: exercise.model.id,
    photoUrl: exercise.model.hasPhoto ? photoUrl(exercise.model) : null,
    prescription,
    repMin: args.repMin,
    repMax: args.repMax,
    setup: setup?.settings ?? null,
    setupNote: setup?.note ?? null,
    raise: null,
  }

  // Веса нет ни в истории, ни со слов. Первый подход называешь ты, дальше
  // план достраивается от того, что реально поставил.
  if (!prescription.top) {
    const workingDone = args.logged.filter((l) => l.kind === 'working').length
    const left = Math.max(0, args.sets + args.extraSets - workingDone)
    const last = args.logged[args.logged.length - 1]

    if (!last) {
      return { ...base, manualEntry: true, planned: [], current: null, upcoming: [], notes }
    }
    if (left === 0) {
      return { ...base, manualEntry: false, planned: [], current: null, upcoming: [], notes }
    }

    // Подсказка «поставь вес сам» относится только к первому подходу —
    // дальше ведём от того, что ты реально поставил.
    notes.length = 0
    notes.push('Веду от веса, который ты поставил в первом подходе')

    const nx = last.feedback
      ? nextSet({
          currentKg: last.weightKg,
          feedback: last.feedback,
          grid,
          pain: last.painZone != null,
          reps: last.reps,
          repMin: args.repMin,
          repMax: args.repMax,
        })
      : null
    if (nx?.note) notes.push(nx.note)

    const next: SetPlan = {
      role: 'working',
      weight: nx?.weight ?? snapKg(last.weightKg, grid, 'nearest'),
      reps: [args.repMin, args.repMax],
    }
    return {
      ...base,
      manualEntry: false,
      planned: [],
      current: next,
      upcoming: Array.from({ length: left - 1 }, () => next),
      raise: args.logged.some((l) => l.painZone) ? null : (nx?.raise ?? null),
      notes,
    }
  }

  const rest = remainingPlan({
    prescription,
    logged: args.logged,
    grid,
    repMin: args.repMin,
    repMax: args.repMax,
  })

  return {
    ...base,
    ...rest,
    manualEntry: false,
    notes: [...notes, ...rest.notes],
  }
}
