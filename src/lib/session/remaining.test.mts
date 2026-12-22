import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { type WeightGrid, prescribe } from '../engine/index.ts'
import { remainingPlan } from './remaining.ts'

type Done = Parameters<typeof remainingPlan>[0]['logged'][number]

/** Гантели с шагом 2 — от 8 до 40. */
const dumbbells: WeightGrid = {
  units: 'kg',
  ladder: Array.from({ length: 17 }, (_, i) => 8 + i * 2),
}

const REP_MIN = 10
const REP_MAX = 12

/**
 * Рабочий вес 30: одиннадцать повторов при цели 12 — вес держим.
 * reps: 12 — цель закрыта, есть повод предложить прибавку.
 */
const planOf = (
  leadKg: number[],
  { reps = 11, ...over }: { reps?: number; extraSets?: number; daysSinceMuscle?: number } = {},
) =>
  prescribe({
    grid: dumbbells,
    repMin: REP_MIN,
    repMax: REP_MAX,
    sets: 3,
    leadKg,
    lastSessionSets: [{ weightKg: 30, reps, feedback: 'on_target' }],
    daysSinceMuscle: 5,
    painRecent: false,
    ...over,
  })

const set = (kind: Done['kind'], weight: number, over: Partial<Done> = {}): Done => ({
  kind,
  weight,
  units: 'kg',
  weightKg: weight,
  reps: REP_MAX,
  feedback: 'on_target',
  painZone: null,
  ...over,
})
const ramp = (weight: number, feedback: Done['feedback'] = 'on_target') =>
  set('ramp', weight, { feedback })
const work = (weight: number, over: Partial<Done> = {}) => set('working', weight, over)

const after = (prescription: ReturnType<typeof planOf>, ...logged: Done[]) => {
  const r = remainingPlan({
    prescription,
    logged,
    grid: dumbbells,
    repMin: REP_MIN,
    repMax: REP_MAX,
  })
  const ahead = r.current ? [r.current, ...r.upcoming] : []
  return {
    ...r,
    offer: r.raise?.weight.weight ?? null,
    ahead: ahead.map((s) => s.weight.weight),
  }
}

describe('вес на подводке не меняет рабочий вес', () => {
  const plan = planOf([14, 22])

  it('до первого подхода остаток — это весь план', () => {
    assert.deepEqual(after(plan).ahead, [14, 22, 30, 30, 30])
  })

  it('взял тяжелее, потому что нужная гантель занята', () => {
    const r = after(plan, ramp(14), ramp(26))
    assert.deepEqual(r.ahead, [30, 30, 30])
    assert.deepEqual(r.notes, [])
  })

  it('взял легче', () => {
    assert.deepEqual(after(plan, ramp(14), ramp(18)).ahead, [30, 30, 30])
  })

  it('подводящий оказался тяжелее рабочего', () => {
    assert.deepEqual(after(plan, ramp(14), ramp(32)).ahead, [30, 30, 30])
  })
})

describe('смена рабочего веса меняет все оставшиеся подходы', () => {
  const plan = planOf([])

  it('подход дался легко — вес сам не растёт', () => {
    assert.deepEqual(after(plan, work(30, { feedback: 'easy' })).ahead, [30, 30])
  })

  it('повторов не хватило', () => {
    assert.deepEqual(after(plan, work(30, { reps: 8, feedback: 'limit' })).ahead, [28, 28])
  })

  it('на рабочем подходе поставлен другой вес', () => {
    assert.deepEqual(after(plan, work(34)).ahead, [34, 34])
  })

  it('рабочий вес не изменился', () => {
    assert.deepEqual(after(plan, work(30)).ahead, [30, 30])
  })

  it('после боли остаётся один облегчённый подход', () => {
    assert.deepEqual(after(plan, work(30, { painZone: 'плечо' })).ahead, [26])
  })
})

describe('подводка не возвращается к поднятому весу', () => {
  const plan = planOf([14, 18, 24])

  it('пройденная ступень пропускается, и об этом сказано', () => {
    const r = after(plan, ramp(20))
    assert.deepEqual(r.ahead, [24, 30, 30, 30])
    assert.deepEqual(r.notes, ['Ты уже поднял 20 — ступень 18 пропускаем'])
  })

  it('пропущенная ступень не возвращается', () => {
    const r = after(plan, ramp(20), ramp(24))
    assert.deepEqual(r.ahead, [30, 30, 30])
    assert.deepEqual(r.notes, [], 'сделанная ступень — не пропущенная')
  })

  it('перескочил сразу несколько', () => {
    const r = after(plan, ramp(24))
    assert.deepEqual(r.ahead, [30, 30, 30])
    assert.deepEqual(r.notes, ['Ты уже поднял 24 — ступени 18, 24 пропускаем'])
  })

  it('вес легче предложенного ступеней не убирает', () => {
    const r = after(plan, ramp(12))
    assert.deepEqual(r.ahead, [18, 24, 30, 30, 30])
    assert.deepEqual(r.notes, [])
  })
})

describe('«Тяжелее, чем ждал» срезает рабочий вес', () => {
  const plan = planOf([14, 22])

  it('до ступени выше фактически поднятого', () => {
    const r = after(plan, ramp(14), ramp(26, 'limit'))
    assert.deepEqual(r.ahead, [28, 28, 28])
    assert.equal(r.notes.length, 1)
  })

  it('срезать нечего — вес из плана и ни слова о срезе', () => {
    const r = after(plan, ramp(14), ramp(32, 'limit'))
    assert.deepEqual(r.ahead, [30, 30, 30])
    assert.deepEqual(r.notes, [])
  })
})

describe('число рабочих подходов не зависит от подводки', () => {
  it('ступень пропущена из-за тяжёлого веса', () => {
    const r = after(planOf([14, 18, 24]), ramp(20), ramp(24), work(30))
    assert.deepEqual(r.ahead, [30, 30])
  })

  it('ступень выпала после среза', () => {
    const r = after(planOf([14, 22]), ramp(14, 'limit'), work(16))
    assert.deepEqual(r.ahead, [16, 16])
  })

  it('добавленный на тренировке подход считается', () => {
    const plan = planOf([14, 18, 24], { extraSets: 1 })
    assert.deepEqual(after(plan, ramp(20), ramp(24), work(30)).ahead, [30, 30, 30])
  })

  it('всё сделано — остатка нет', () => {
    const r = after(planOf([14, 22]), ramp(14), ramp(26), work(30), work(30), work(30))
    assert.equal(r.current, null)
    assert.equal(r.planned.length, 5)
  })
})

describe('прибавку приложение только предлагает', () => {
  const earned = planOf([14, 22], { reps: 12 })

  it('цель закрыта в прошлый раз: вес прежний, вопрос — на первом рабочем', () => {
    assert.deepEqual(after(earned).ahead, [14, 22, 30, 30, 30])
    assert.equal(after(earned).offer, null, 'на подводке не спрашиваем')
    assert.equal(after(earned, ramp(14)).offer, null)

    const r = after(earned, ramp(14), ramp(22))
    assert.deepEqual(r.ahead, [30, 30, 30])
    assert.equal(r.offer, 32)
    assert.equal(r.raise?.reason, 'В прошлый раз цель закрыта')
  })

  it('без подводки спрашиваем сразу', () => {
    assert.equal(after(planOf([], { reps: 12 })).offer, 32)
  })

  it('отказался — на следующих подходах не повторяем', () => {
    const r = after(earned, ramp(14), ramp(22), work(30))
    assert.deepEqual(r.ahead, [30, 30])
    assert.equal(r.offer, null)
  })

  it('согласился — новый вес у всех оставшихся', () => {
    const r = after(earned, ramp(14), ramp(22), work(32))
    assert.deepEqual(r.ahead, [32, 32])
    assert.equal(r.offer, null)
  })

  it('подход дался легко', () => {
    const r = after(planOf([]), work(30, { feedback: 'easy' }))
    assert.equal(r.offer, 32)
    assert.equal(r.raise?.reason, 'Было легко')
  })

  it('повторов вышло больше цели', () => {
    const r = after(planOf([]), work(30, { reps: 15 }))
    assert.deepEqual(r.ahead, [30, 30])
    assert.equal(r.offer, 32)
  })

  it('подводка далась тяжело — не предлагаем', () => {
    assert.equal(after(earned, ramp(14), ramp(22, 'limit')).offer, null)
    const uncut = after(earned, ramp(14), ramp(32, 'limit'))
    assert.deepEqual(uncut.ahead, [30, 30, 30])
    assert.equal(uncut.offer, null, 'и когда срезать было нечего — тоже')
  })

  it('после перерыва сначала молчим, на «легко» предлагаем прежний вес', () => {
    // 30 после месяца перерыва — это 27, ближайшая ступень 26 или 28.
    const plan = planOf([], { reps: 12, daysSinceMuscle: 30 })
    const start = after(plan)
    assert.ok(start.ahead[0] < 30)
    assert.equal(start.offer, null)

    const r = after(plan, work(start.ahead[0], { feedback: 'easy' }))
    assert.equal(r.ahead[0], start.ahead[0], 'сам вес не возвращается')
    assert.equal(r.offer, 30)
  })

  it('после боли в этом упражнении не предлагаем', () => {
    const r = after(planOf([]), work(30, { painZone: 'плечо' }), work(26, { feedback: 'easy' }))
    assert.deepEqual(r.ahead, [26])
    assert.equal(r.offer, null)
  })

  it('все подходы сделаны — предлагать не к чему', () => {
    const r = after(planOf([]), work(30), work(30), work(30, { feedback: 'easy' }))
    assert.equal(r.current, null)
    assert.equal(r.offer, null)
  })
})

it('сделанная часть плана повторяет записи: лента сопоставляет их по номеру', () => {
  const r = after(planOf([14, 22]), ramp(14, 'limit'), work(16))
  assert.deepEqual(
    r.planned.map((s) => [s.role, s.weight.weight]),
    [
      ['ramp', 14],
      ['working', 16],
      ['working', 16],
      ['working', 16],
    ],
  )
})
