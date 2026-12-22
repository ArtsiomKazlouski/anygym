/**
 * Движок веса (docs/DESIGN.md, раздел 5).
 *
 * Функции чистые: на вход — факты из истории, на выход — план подходов.
 * Никаких обращений к БД, поэтому всё поведение проверяется тестами.
 */

import { type SnappedWeight, type WeightGrid, rampGrid, snapKg, stepKg } from './weights.ts'

export type SetFeedback = 'easy' | 'on_target' | 'limit' | 'failed'

/**
 * 'declared' и 'probe' больше не выдаются: заявленный вес убран, а разведка
 * от соседнего упражнения не пережила отказ от паттернов. Значения оставлены —
 * на них ссылаются старые записи подходов.
 */
export type PrescriptionSource =
  'history' | 'declared' | 'probe' | 'manual' | 'deload' | 'pain_backoff'

/** 'ramp' — подводящий подход, в прогрессии не участвует, как и разминка. */
export type SetRole = 'warmup' | 'ramp' | 'working'

export type LoggedSet = {
  weightKg: number
  reps: number
  feedback: SetFeedback
}

/** Коэффициенты вынесены сюда, чтобы калибровать их по накопленным данным. */
export const PAIN_BACKOFF_FACTOR = 0.9
export const RESET_AFTER_DAYS = 90

/** Откат за паузу: дни без работы на МЫШЕЧНУЮ ГРУППУ -> множитель. */
export const DELOAD_TABLE: readonly { upToDays: number; factor: number }[] = [
  { upToDays: 10, factor: 1.0 },
  { upToDays: 21, factor: 0.95 },
  { upToDays: 42, factor: 0.9 },
  { upToDays: RESET_AFTER_DAYS, factor: 0.85 },
]

export type PrescribeContext = {
  grid: WeightGrid
  /** Диапазон повторов. Один на всё упражнение, включая подводящие. */
  repMin: number
  repMax: number
  /** Сколько рабочих подходов — все на одном весе. */
  sets?: number
  /** Подходы сверх плана, добавленные на тренировке. Идут тем же весом. */
  extraSets?: number
  /**
   * Подводка, заданная килограммами: ступени по возрастанию.
   * Числа пользовательские — движок кладёт их на обычную сетку железки
   * и грубым шагом подводки не трогает. Иначе введённые 90 на штанге
   * с грубым шагом 20 превратились бы в 80.
   */
  leadKg?: number[]
  /**
   * Подводка, заданная долями рабочего веса. Считается движком, поэтому
   * ложится на грубый шаг подводки: считать ступени — его работа, значит
   * его же работа сделать их удобными для блинов.
   *
   * Задаётся ровно одно из двух полей. Пусто в обоих — подводки нет,
   * упражнение начинается сразу с рабочего веса.
   */
  leadPercents?: number[]
  /** Рабочие подходы последней сессии на ЭТОЙ МОДЕЛИ. Подводящие и разминку не передавать. */
  lastSessionSets: LoggedSet[]
  /**
   * Дней с последней работы на ЭТУ МЫШЕЧНУЮ ГРУППУ, включая текущую сессию.
   * Второе упражнение на ту же группу в один день даёт 0 и отката не получает.
   * null — группа не тренировалась никогда.
   */
  daysSinceMuscle: number | null
  /** Была ли отмечена боль на этой модели в последних двух сессиях. */
  painRecent: boolean
}

export type SetPlan = {
  role: SetRole
  weight: SnappedWeight
  reps: readonly [number, number]
}

/**
 * Предложение прибавить. Вес приложение само не поднимает: рост нагрузки —
 * решение человека, а на поддержании или дефиците калорий он не нужен вовсе.
 */
export type Raise = {
  weight: SnappedWeight
  /** Почему есть повод — показывается рядом с выбором. */
  reason: string
}

export type Prescription = {
  /** Рабочий вес — на нём висит прогрессия. null = истории нет. */
  top: SnappedWeight | null
  /** Полный план подходов по порядку, включая разминку и подводящие. */
  sets: SetPlan[]
  source: PrescriptionSource
  /**
   * Вес до отката за паузу. Если первый подход получит 'easy', предложим
   * вернуться сюда, а не прибавить ступень к откаченному.
   */
  preDeloadKg: number | null
  /** Повод прибавить с прошлой тренировки. null = повода нет или он не к месту. */
  raise: Raise | null
  /** Человекочитаемые пояснения — их показывает UI, чтобы подсказка не выглядела магией. */
  notes: string[]
}

/**
 * Вес, облегчённый на долю.
 *
 * Не просто умножение: на гравитроне вес отрицательный, и минус сорок,
 * умноженные на 0.9, — это минус тридцать шесть, то есть помощи МЕНЬШЕ.
 * После боли приложение писало «вес снижен» и оставляло прежний.
 */
function lighten(kg: number, factor: number): number {
  return kg - Math.abs(kg) * (1 - factor)
}

/** Множитель отката за паузу. reset = полный сброс в разведку. */
export function deloadFactor(days: number | null): { factor: number; reset: boolean } {
  if (days == null) return { factor: 1, reset: false }
  if (days > RESET_AFTER_DAYS) return { factor: 1, reset: true }
  for (const row of DELOAD_TABLE) {
    if (days <= row.upToDays) return { factor: row.factor, reset: false }
  }
  return { factor: 1, reset: false }
}

/**
 * Опорный вес по прошлой сессии.
 *
 * Берём последний подход, который НЕ был провален: рост внутри сессии
 * (50 -> 55 по фидбеку 'легко') должен переноситься, а финальный
 * проваленный подход не должен опускать базу дважды — за него уже
 * отвечает межсессионная прогрессия.
 */
export function baseFromLastSession(sets: LoggedSet[]): number | null {
  if (sets.length === 0) return null
  for (let i = sets.length - 1; i >= 0; i--) {
    if (sets[i].feedback !== 'failed') return sets[i].weightKg
  }
  return sets[sets.length - 1].weightKg
}

/**
 * Подход считается проваленным, если повторов вышло меньше нижней границы
 * диапазона.
 *
 * Отдельной кнопки «не добил» нет намеренно: она дублировала бы число повторов.
 * Кнопка отвечает на то, чего число сказать не может — чего подход стоил.
 * Поэтому «8 повторов при цели 10-12 + на пределе» это провал, а те же
 * 8 повторов с ответом «легко» — просто ты прервался по своим причинам,
 * и вес тут ни при чём.
 */
export function isFailed(set: LoggedSet, repMin: number): boolean {
  if (set.feedback === 'failed') return true // данные, записанные старой формой
  return set.reps < repMin && set.feedback !== 'easy'
}

/**
 * Межсессионная прогрессия (раздел 5.4): -1 вниз, 0 держим, +1 есть повод
 * прибавить. Решает о прибавке человек, см. Raise.
 *
 * Решает ПЕРВЫЙ подход, сделанный НА ОПОРНОМ ВЕСЕ.
 *
 * Почему первый, а не все: второй и третий подходы на том же весе всегда
 * слабее первого — это накопленная усталость, а не приговор весу. Требовать
 * верх диапазона от всех значило бы не дать вырасти никогда, особенно когда
 * перед работой есть подводка; считать проваленными всех, кто не дотянул, —
 * наоборот, утягивать вес вниз каждую тренировку.
 *
 * Почему на опорном, а не вообще первый: вес внутри тренировки может вырасти
 * (5.5), и тогда опорным становится уже поднятый. Судить по подходу на старом
 * весе значило бы начислить прибавку дважды — один раз внутри тренировки,
 * второй между ними. Живой случай: 90×9 при цели 8 подняли вес до 95, на 95
 * вышло 7 — а приложение всё равно предложило 100, потому что девятку видело
 * на девяноста. Опорный вес и подход, по которому судим, обязаны быть из
 * одного и того же места.
 *
 * Между тренировками решают повторы, а не кнопка. Раньше ответ «на пределе»
 * хоть на одном подходе блокировал рост — и прогресс становился невозможен:
 * последний подход на верхней границе диапазона почти всегда ощущается
 * предельным, в этом и смысл границы.
 *
 * Кнопка по-прежнему правит вес внутри тренировки — там она к месту.
 */
export function interSessionDelta(
  sets: LoggedSet[],
  repMin: number,
  repMax: number,
): -1 | 0 | 1 {
  const baseKg = baseFromLastSession(sets)
  if (baseKg == null) return 0

  // Опорный вес взят из этих же подходов, так что подход на нём есть всегда;
  // запасной вариант — на случай, если опору однажды начнут считать иначе.
  const judged = sets.find((s) => Math.abs(s.weightKg - baseKg) < 1e-9) ?? sets[0]
  if (!judged) return 0

  if (isFailed(judged, repMin)) return -1
  return judged.reps >= repMax ? 1 : 0
}

/**
 * Строит план подходов от рабочего веса: сначала подводка, потом работа.
 *
 * Подводка и рабочие подходы — не две разные схемы, а две части одного
 * упражнения. Подводки может не быть вовсе, и тогда упражнение начинается
 * сразу с рабочего веса; рабочих подходов всегда хотя бы один.
 *
 * Отдельного вида «разминка» нет: подводка и есть разминка, просто
 * записанная, а не подразумеваемая.
 */
function buildSets(ctx: PrescribeContext, top: SnappedWeight): SetPlan[] {
  const { grid, repMin, repMax } = ctx
  const coarse = rampGrid(grid)
  const plan: SetPlan[] = []

  // Килограммы человек назвал сам и уже выбрал их собираемыми из блинов —
  // такие числа округляются обычной сеткой, как страховка. Проценты считает
  // движок, и вот их он кладёт на грубый шаг: 63 от рабочего веса должны
  // стать шестьюдесятью, а не 62.5, которые пришлось бы собирать мелочью.
  // Доли от рабочего веса считаются, только пока он положительный. На
  // гравитроне рабочий вес отрицательный — противовес помогает, — и 60 %
  // от минус тридцати это минус восемнадцать, то есть подход ТЯЖЕЛЕЕ рабочего.
  // Подводка процентами там не имеет смысла и просто не строится.
  const fromKg = Boolean(ctx.leadKg?.length) || top.weightKg <= 0
  const lead = (
    fromKg ? (ctx.leadKg ?? []) : (ctx.leadPercents ?? []).map((p) => p * top.weightKg)
  )
    .slice()
    .sort((a, b) => a - b)
  const leadGrid = fromKg ? grid : coarse

  let previousKg = -Infinity
  for (const kg of lead) {
    const weight = snapKg(kg, leadGrid, 'nearest')

    // Ступень обязана быть строго выше предыдущей и строго ниже рабочего веса.
    // Первое отсекает схлопнувшиеся на грубой сетке, второе — подводку,
    // переросшую рабочий вес после отката за паузу: подводить уже не к чему.
    if (weight.weightKg <= previousKg || weight.weightKg >= top.weightKg) continue
    previousKg = weight.weightKg

    // Повторы на подводке те же, что в упражнении. Считать их отдельно значит
    // решать за человека, как ему разминаться, — а этого приложение не знает.
    plan.push({ role: 'ramp', weight, reps: [repMin, repMax] })
  }

  for (let i = 0; i < Math.max(1, ctx.sets ?? 3) + (ctx.extraSets ?? 0); i++) {
    plan.push({ role: 'working', weight: top, reps: [repMin, repMax] })
  }

  return plan
}

/** Предложение, если ступень и правда тяжелее: у верха сетки прибавлять нечего. */
function raiseFrom(current: SnappedWeight, to: SnappedWeight, reason: string): Raise | null {
  return to.weightKg > current.weightKg + 1e-9 ? { weight: to, reason } : null
}

export function prescribe(ctx: PrescribeContext): Prescription {
  const { grid, repMax } = ctx
  const notes: string[] = []
  let earned = false

  const { factor: pauseFactor, reset } = deloadFactor(ctx.daysSinceMuscle)
  const historyBase = reset ? null : baseFromLastSession(ctx.lastSessionSets)

  let source: PrescriptionSource
  let topKg: number

  if (historyBase != null) {
    source = 'history'
    const delta = interSessionDelta(ctx.lastSessionSets, ctx.repMin, repMax)
    if (delta === 1) {
      topKg = historyBase
      earned = true
      notes.push('Вес держим')
    } else if (delta === -1) {
      topKg = stepKg(historyBase, grid, -1).weightKg
      notes.push('Повторы не добраны — минус ступень')
    } else {
      topKg = historyBase
      notes.push('Вес держим, растём в повторах')
    }
  } else {
    // Веса нет — и угадывать его не от чего.
    //
    // Раньше он брался от соседнего упражнения того же паттерна с коэффициентом.
    // По мышечной группе так делать нельзя: жим и сведение — одна грудь, но
    // сотня в жиме не означает сотню в разводке. Ошибиться здесь вверх
    // означает подсунуть травмоопасный вес на незнакомой железке.
    return {
      top: null,
      sets: [],
      source: 'manual',
      preDeloadKg: null,
      raise: null,
      notes: [
        reset
          ? `Перерыв больше ${RESET_AFTER_DAYS} дней — начинаем заново, поставь вес сам`
          : 'Истории по этому упражнению нет — поставь вес сам, дальше подхвачу',
      ],
    }
  }

  // Откат за паузу — только поверх истории; разведка и так занижена.
  let preDeloadKg: number | null = null
  if (source === 'history' && pauseFactor < 1) {
    preDeloadKg = topKg
    topKg = lighten(topKg, pauseFactor)
    source = 'deload'
    notes.push(
      `Перерыв ${ctx.daysSinceMuscle} дн. — минус ${Math.round((1 - pauseFactor) * 100)}% на верхний подход`,
    )
  }

  if (ctx.painRecent) {
    if (preDeloadKg == null) preDeloadKg = topKg
    topKg = lighten(topKg, PAIN_BACKOFF_FACTOR)
    source = 'pain_backoff'
    notes.push('В прошлый раз на этом упражнении была боль — рост заморожен, вес снижен')
  }

  // Откаты — к ближайшей ступени сетки.
  //
  // Именно к ближайшей, а не строго вниз: на грубой сетке (шаг 20 кг при рабочих 100)
  // округление вниз превратило бы откат в −20% вместо запрошенных −5%. Побочный
  // эффект осознанный: если снижение меньше половины шага, сетка его не выражает
  // и вес остаётся прежним.
  //
  // Ограничение сверху — страховка на случай, когда прежний вес не лежит на текущей
  // сетке (история пришла с экземпляра с другим шагом или в других единицах).
  let top = snapKg(topKg, grid, 'nearest')
  if (preDeloadKg != null && top.weightKg > preDeloadKg) {
    top = snapKg(topKg, grid, 'down')
  }

  return {
    top,
    sets: buildSets(ctx, top),
    source,
    preDeloadKg,
    // После отката прибавлять не время: сначала посмотрим, как пойдёт сниженный.
    raise:
      earned && source === 'history'
        ? raiseFrom(top, stepKg(top.weightKg, grid, 1), 'В прошлый раз цель закрыта')
        : null,
    notes,
  }
}

export type NextSet =
  | { action: 'continue'; weight: SnappedWeight; raise: Raise | null; note?: string }
  | { action: 'stop_or_reduce'; weight: SnappedWeight; raise: null; note: string }

/**
 * Авторегуляция внутри упражнения при прямой схеме (раздел 5.5).
 * Вниз вес идёт сам, вверх — только предложение (raise).
 * preDeloadKg — вес до отката за паузу: на фидбеке 'легко' предлагаем вернуться
 * к нему, а не прибавить ступень к заниженному.
 */
export function nextSet(args: {
  currentKg: number
  feedback: SetFeedback
  grid: WeightGrid
  preDeloadKg?: number | null
  pain?: boolean
  /** Повторы и границы диапазона: вместе они перевешивают кнопку. */
  reps?: number | null
  repMin?: number | null
  repMax?: number | null
}): NextSet {
  const { currentKg, feedback, grid, preDeloadKg, pain, reps, repMin, repMax } = args

  if (pain) {
    return {
      action: 'stop_or_reduce',
      weight: stepKg(stepKg(currentKg, grid, -1).weightKg, grid, -1),
      raise: null,
      note: 'Была боль — упражнение лучше завершить; если продолжаешь, то отсюда',
    }
  }

  // Провал выводится из повторов, а не из отдельной кнопки.
  if (reps != null && repMin != null && reps < repMin && feedback !== 'easy') {
    return {
      action: 'continue',
      weight: stepKg(currentKg, grid, -1),
      raise: null,
      note: `Повторов вышло ${reps} при цели от ${repMin} — минус ступень`,
    }
  }

  const hold = snapKg(currentKg, grid, 'nearest')

  switch (feedback) {
    case 'easy': {
      if (preDeloadKg != null && preDeloadKg > currentKg) {
        const before = snapKg(preDeloadKg, grid, 'nearest')
        return {
          action: 'continue',
          weight: hold,
          raise: raiseFrom(hold, before, `Было легко, а до снижения стояло ${before.weight}`),
        }
      }
      return {
        action: 'continue',
        weight: hold,
        raise: raiseFrom(hold, stepKg(currentKg, grid, 1), 'Было легко'),
      }
    }
    case 'on_target': {
      // Повод прибавить посреди упражнения — только если повторов вышло БОЛЬШЕ
      // цели: пятнадцать при цели двенадцать — это лёгкий вес, ждать следующей
      // тренировки незачем.
      //
      // Ровно по цели — не повод: рабочие подходы делаются одним весом, чтобы
      // их можно было сравнить между собой и с прошлой неделей. О прибавке
      // за закрытую цель спросит межсессионная прогрессия, и спросит один раз,
      // а не дважды за ту же работу.
      return {
        action: 'continue',
        weight: hold,
        raise:
          reps != null && repMax != null && reps > repMax
            ? raiseFrom(hold, stepKg(currentKg, grid, 1), `Вышло ${reps} при цели ${repMax}`)
            : null,
      }
    }
    case 'limit':
      return {
        action: 'continue',
        weight: hold,
        raise: null,
        note: 'На пределе — вес в следующем подходе держим',
      }
    case 'failed':
      return { action: 'continue', weight: stepKg(currentKg, grid, -1), raise: null }
  }
}

/**
 * Срезает остаток упражнения, если подводящий дался тяжелее ожидаемого.
 *
 * Это и есть «переходим выше или нет»: подводка существует затем, чтобы
 * решение о рабочем весе принималось по сегодняшнему самочувствию, а не
 * по записи недельной давности.
 *
 * Срезается рабочий вес — и сразу для всех оставшихся рабочих подходов:
 * если 80 пошло на пределе, то 90 не станет легче к третьему подходу.
 *
 * Сделанный подход в sets — с фактическим весом, а не с предложенным: ступень
 * выше отсчитывается от того, что поднято. Поднятое бывает и не легче рабочего
 * веса — нужную гантель заняли, — и тогда срезать нечего.
 */
export function capRamp(args: {
  sets: SetPlan[]
  doneIndex: number
  feedback: SetFeedback
  grid: WeightGrid
}): { remaining: SetPlan[]; note?: string } {
  const { sets, doneIndex, feedback, grid } = args
  const rest = sets.slice(doneIndex + 1)
  if (rest.length === 0) return { remaining: [] }

  if (feedback === 'failed') {
    return {
      remaining: [],
      note: 'Подводящий не добит — рабочие подходы сегодня пропускаем',
    }
  }

  if (feedback !== 'limit') return { remaining: rest }

  const working = rest.filter((x) => x.role === 'working')
  if (working.length === 0) return { remaining: rest }

  const top = stepKg(sets[doneIndex].weight.weightKg, grid, 1)
  if (top.weightKg >= working[0].weight.weightKg) return { remaining: rest }

  // Рабочие подходы остаются всегда — иначе за упражнение не зацепится
  // прогрессия. Подводящие, которые после среза оказались не легче рабочего
  // веса, отпадают: подводить уже не к чему.
  const lead = rest.filter((x) => x.role === 'ramp' && x.weight.weightKg < top.weightKg)
  const capped = working.map((x): SetPlan => ({ ...x, weight: top }))

  return {
    remaining: [...lead, ...capped],
    note: 'Подводящий был на пределе — рабочий вес срезан на ступень',
  }
}
