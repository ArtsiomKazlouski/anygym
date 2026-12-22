import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  baseFromLastSession,
  deloadFactor,
  interSessionDelta,
  nextSet,
  prescribe,
  capRamp,
  isFailed,
  type LoggedSet,
  type Prescription,
} from './prescribe.ts'
import { gridOptions, lowestWeight, snapKg, stepKg, toKg, type WeightGrid } from './weights.ts'

/** Грузоблок: равномерный шаг от минимума. */
const stack = (step: number, min = step, max = 200): WeightGrid => ({
  units: 'kg',
  step,
  min,
  max,
})

/** Гантельный ряд: шаг неравномерный, поэтому задан явно. */
const dumbbells: WeightGrid = {
  units: 'kg',
  ladder: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 34, 38, 42],
}

const sets = (...s: [number, number, LoggedSet['feedback']][]): LoggedSet[] =>
  s.map(([weightKg, reps, feedback]) => ({ weightKg, reps, feedback }))

const workingOf = (p: Prescription) => p.sets.filter((s) => s.role === 'working')
const rampOf = (p: Prescription) => p.sets.filter((s) => s.role === 'ramp')

describe('дискретизация', () => {
  it('никогда не называет вес вне сетки', () => {
    const g = stack(5)
    for (const target of [1, 7.3, 33.4, 47.5, 96.1, 500]) {
      for (const dir of ['down', 'up', 'nearest'] as const) {
        const w = snapKg(target, g, dir).weight
        assert.equal(w % 5, 0, `${target} ${dir} -> ${w}`)
        assert.ok(w >= 5 && w <= 200)
      }
    }
  })

  it('идёт по ряду гантелей, а не прибавляет шаг', () => {
    // В ряду после 30 идёт 34: равномерная прибавка дала бы несуществующие 32.
    assert.equal(stepKg(30, dumbbells, 1).weight, 34)
    assert.equal(stepKg(34, dumbbells, -1).weight, 30)
    assert.equal(stepKg(42, dumbbells, 1).weight, 42, 'выше ряда не поднимаемся')
    assert.equal(stepKg(2, dumbbells, -1).weight, 2, 'ниже ряда не опускаемся')
  })

  it('считает фунтовый стек в килограммах', () => {
    const lbStack: WeightGrid = { units: 'lb', step: 10, min: 20, max: 300 }
    const w = snapKg(45, lbStack, 'nearest')
    assert.equal(w.units, 'lb')
    assert.equal(w.weight % 10, 0)
    assert.ok(Math.abs(w.weightKg - 45) < 2.3, `${w.weight} lb = ${w.weightKg} kg`)
  })

  it('в фунтах шагает на одну ступень, а не на две', () => {
    // 50 фунтов хранятся как 22.68 кг и возвращаются как 50.0009.
    for (const step of [2.5, 5, 10, 15]) {
      const lb: WeightGrid = { units: 'lb', step, min: step, max: 400 }
      for (let w = step * 2; w <= 300; w += step) {
        assert.equal(stepKg(toKg(w, 'lb'), lb, 1).weight, w + step, `${w} + ${step}`)
        assert.equal(stepKg(toKg(w, 'lb'), lb, -1).weight, w - step, `${w} - ${step}`)
        assert.equal(snapKg(toKg(w, 'lb'), lb, 'down').weight, w)
        assert.equal(snapKg(toKg(w, 'lb'), lb, 'up').weight, w)
      }
    }
  })

  it('вес не с этой сетки идёт к соседней ступени, а не через одну', () => {
    assert.equal(stepKg(31, stack(5), 1).weight, 35)
    assert.equal(stepKg(31, stack(5), -1).weight, 30)
    assert.equal(stepKg(31, dumbbells, 1).weight, 34)
    assert.equal(stepKg(33, dumbbells, -1).weight, 30)
  })

  it('вес из плана есть в барабане, даже если он не с основной сетки', () => {
    const g: WeightGrid = { units: 'kg', step: 5, rampStep: 12, min: 5, max: 100 }
    assert.ok(!gridOptions(g).includes(17))
    assert.deepEqual(gridOptions(g, { include: 17 }).slice(0, 5), [5, 10, 15, 17, 20])
  })

  it('верх не кратен шагу — последней остаётся целая ступень', () => {
    const g: WeightGrid = { units: 'kg', step: 7, min: 5, max: 100 }
    assert.equal(snapKg(500, g).weight, 96)
    assert.ok(gridOptions(g).includes(snapKg(500, g).weight), 'и она есть в барабане')
  })

  it('отсчитывает штангу от грифа', () => {
    const barbell: WeightGrid = { units: 'kg', step: 2.5, barWeight: 20, max: 200 }
    assert.equal(snapKg(20, barbell, 'nearest').weight, 20, 'пустой гриф достижим')
    assert.equal(snapKg(61, barbell, 'nearest').weight, 60)
    assert.equal(snapKg(10, barbell, 'down').weight, 20, 'легче грифа не бывает')
  })
})

describe('противовес: вес отрицательный, и меньше помощи — это прогресс', () => {
  // Гравитрон: стек помогает подтянуться, поэтому его вес записывается
  // минусом к собственному. Шкала получается сплошной: −30 помощи, −20,
  // ноль это свой вес на турнике, +2.5 — турник с блином.
  const gravitron: WeightGrid = { units: 'kg', step: 5, min: -100, max: -5 }

  it('ступень вверх уменьшает помощь', () => {
    assert.equal(stepKg(-30, gravitron, 1).weight, -25)
    assert.equal(stepKg(-30, gravitron, -1).weight, -35)
  })

  it('ниже и выше сетки не выходит', () => {
    assert.equal(stepKg(-5, gravitron, 1).weight, -5, 'легче, чем даёт стек, не бывает')
    assert.equal(stepKg(-100, gravitron, -1).weight, -100)
  })

  it('перерыв и боль добавляют помощь, а не убирают', () => {
    const from = {
      grid: gravitron,
      repMin: 8,
      repMax: 10,
      lastSessionSets: sets([-40, 9, 'on_target']),
    }
    const pain = prescribe({ ...from, daysSinceMuscle: 3, painRecent: true })
    assert.equal(pain.top?.weight, -45)
    const pause = prescribe({ ...from, daysSinceMuscle: 30, painRecent: false })
    assert.equal(pause.top?.weight, -45)
    assert.equal(pause.preDeloadKg, -40)
  })

  it('барабан выбора идёт от самой большой помощи к самой маленькой', () => {
    const opts = gridOptions(gravitron)
    assert.equal(opts[0], -100)
    assert.equal(opts[opts.length - 1], -5)
    assert.ok(opts.every((w) => w < 0))
  })

  it('закрытый диапазон предлагает снять помощь, а не добавить', () => {
    const p = prescribe({
      grid: gravitron,
      repMin: 10,
      repMax: 12,
      sets: 3,
      lastSessionSets: sets([-20, 12, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.equal(p.top?.weight, -20)
    assert.equal(p.raise?.weight.weight, -15, 'с −20 на −15: подтягиваешься с меньшей помощью')
  })

  it('недобор повторов помощь возвращает', () => {
    const p = prescribe({
      grid: gravitron,
      repMin: 10,
      repMax: 12,
      sets: 3,
      lastSessionSets: sets([-20, 8, 'limit']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.equal(p.top?.weight, -25)
  })

  it('подводка процентами на отрицательном весе не строится', () => {
    // 60 % от −30 это −18, то есть подход ТЯЖЕЛЕЕ рабочего. Не подводка.
    const p = prescribe({
      grid: gravitron,
      repMin: 10,
      repMax: 12,
      sets: 2,
      leadPercents: [0.6, 0.8],
      lastSessionSets: sets([-30, 11, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.map((x) => x.weight.weight),
      [-30, -30],
    )
    assert.ok(p.sets.every((x) => x.role === 'working'))
  })

  it('нижняя граница железки — это её минимум, а не ноль', () => {
    assert.equal(lowestWeight(gravitron), -100)
    assert.equal(lowestWeight({ units: 'kg', step: 2.5, min: 0, max: 40 }), 0)
    assert.equal(lowestWeight({ units: 'kg', ladder: [2, 4, 6] }), 2)
    assert.equal(lowestWeight({ units: 'kg', step: 5, barWeight: 20 }), 0, 'минимума нет')
  })
})

describe('межсессионная прогрессия', () => {
  it('даёт повод, когда закрыт верх диапазона без надрыва', () => {
    assert.equal(
      interSessionDelta(
        sets([50, 12, 'easy'], [50, 12, 'on_target'], [50, 12, 'on_target']),
        8,
        12,
      ),
      1,
    )
  })

  it('не даёт повода, пока первый подход не закрыл диапазон', () => {
    assert.equal(interSessionDelta(sets([50, 11, 'on_target'], [50, 12, 'limit']), 8, 12), 0)
  })

  it('решает первый рабочий подход, а не все сразу', () => {
    // Второй и третий на том же весе всегда слабее первого — это усталость,
    // а не приговор весу. Требовать верх диапазона от всех значило бы
    // не дать вырасти никогда, особенно когда перед работой есть подводка.
    assert.equal(
      interSessionDelta(
        sets([50, 12, 'on_target'], [50, 10, 'limit'], [50, 8, 'limit']),
        8,
        12,
      ),
      1,
      'первый закрыл диапазон — повод есть, просадка дальше нормальна',
    )
  })

  it('снижает, когда провален первый подход', () => {
    // Провал выводится из повторов: 6 при цели от 8 с ответом «на пределе».
    assert.equal(interSessionDelta(sets([50, 6, 'limit'], [50, 8, 'on_target']), 8, 12), -1)
  })

  it('не снижает из-за просевших последних подходов', () => {
    assert.equal(
      interSessionDelta(sets([50, 10, 'on_target'], [50, 6, 'limit'], [50, 5, 'limit']), 8, 12),
      0,
      'вес держим: первый подход был в диапазоне',
    )
  })

  it('не считает провалом недобор, если подход был лёгким', () => {
    // Прервался по своим причинам — вес тут ни при чём.
    assert.equal(interSessionDelta(sets([50, 6, 'easy'], [50, 11, 'on_target']), 8, 12), 0)
  })

  it('судит подход на опорном весе, а не на том, с которого начали', () => {
    // Живой случай: жим узким хватом 24 сентября. 90x9 при цели 8 подняли вес
    // до 95 прямо в тренировке, на 95 вышло 7. Приложение предложило 100,
    // потому что девятку видело на девяноста: опорный вес брало из последнего
    // подхода, а решение — из первого. Прибавка начислялась дважды.
    const sets24 = sets([90, 9, 'on_target'], [95, 7, 'on_target'], [95, 6, 'limit'])
    assert.equal(baseFromLastSession(sets24), 95)
    assert.equal(interSessionDelta(sets24, 6, 8), 0, 'на 95 вышло 7 при цели 8 — держим')

    const p = prescribe({
      grid: { units: 'kg', step: 5, rampStep: 20, barWeight: 20, max: 200 },
      repMin: 6,
      repMax: 8,
      sets: 3,
      lastSessionSets: sets24,
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.equal(p.top?.weight, 95)
    assert.equal(p.raise, null, 'и сотню не предлагаем')
  })

  it('рост внутри тренировки не отменяет повода, если он закрепился', () => {
    // Разведка: вес лез вверх по фидбеку «легко» и на верхней ступени
    // диапазон всё-таки закрылся. Значит прибавка заслужена — но считается
    // она от того веса, на котором закрылась.
    const climb = sets([24, 12, 'easy'], [30, 12, 'easy'], [36, 12, 'on_target'])
    assert.equal(baseFromLastSession(climb), 36)
    assert.equal(interSessionDelta(climb, 10, 12), 1)
  })

  it('переносит рост, случившийся внутри сессии', () => {
    // 50 -> 55 по фидбеку 'легко'; финальный провал не должен опускать базу дважды.
    assert.equal(baseFromLastSession(sets([50, 12, 'easy'], [55, 9, 'on_target'])), 55)
    assert.equal(baseFromLastSession(sets([50, 12, 'easy'], [55, 4, 'failed'])), 50)
  })
})

describe('откат за паузу', () => {
  it('следует таблице из DESIGN.md', () => {
    assert.equal(deloadFactor(4).factor, 1)
    assert.equal(deloadFactor(10).factor, 1)
    assert.equal(deloadFactor(14).factor, 0.95)
    assert.equal(deloadFactor(30).factor, 0.9)
    assert.equal(deloadFactor(60).factor, 0.85)
    assert.equal(deloadFactor(120).reset, true)
  })

  it('не трогает второе упражнение на ту же группу в один день', () => {
    assert.equal(deloadFactor(0).factor, 1)
  })
})

describe('примеры из DESIGN.md, раздел 6', () => {
  it('1. знакомая железка: вес прежний, прибавка — предложением', () => {
    const p = prescribe({
      grid: stack(5),
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([50, 12, 'easy'], [50, 12, 'on_target'], [50, 12, 'on_target']),
      daysSinceMuscle: 4,
      painRecent: false,
    })
    assert.equal(p.source, 'history')
    assert.equal(p.top?.weight, 50)
    assert.ok(p.sets.every((s) => s.weight.weight === 50))
    assert.equal(p.raise?.weight.weight, 55)
    assert.ok(p.raise?.reason)
  })

  it('2. незнакомое упражнение — вес спрашиваем, а не угадываем', () => {
    // По мышечной группе вес соседнего упражнения ничего не говорит:
    // сотня в жиме не означает сотню в разводке, и промах вверх на
    // незнакомой железке — это травма.
    const p = prescribe({
      grid: stack(5),
      repMin: 8,
      repMax: 12,
      lastSessionSets: [],
      daysSinceMuscle: 3,
      painRecent: false,
    })
    assert.equal(p.source, 'manual')
    assert.equal(p.top, null)
  })

  it('3. пауза 30 дней: −10%, а на «легко» предлагаем вернуться к прежнему', () => {
    const grid = stack(10, 10)
    const p = prescribe({
      grid,
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([120, 10, 'on_target'], [120, 10, 'on_target']),
      daysSinceMuscle: 30,
      painRecent: false,
    })
    assert.equal(p.source, 'deload')
    assert.equal(p.top?.weight, 110)
    assert.equal(p.preDeloadKg, 120)
    assert.equal(p.raise, null)

    const after = nextSet({
      currentKg: p.top!.weightKg,
      feedback: 'easy',
      grid,
      preDeloadKg: p.preDeloadKg,
    })
    assert.equal(after.action, 'continue')
    assert.equal(after.weight.weight, 110, 'сам вес не растёт')
    assert.equal(after.raise?.weight.weight, 120)
  })

  it('после перерыва прибавку за прошлый раз не предлагаем', () => {
    const p = prescribe({
      grid: stack(10, 10),
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([120, 12, 'on_target']),
      daysSinceMuscle: 30,
      painRecent: false,
    })
    assert.equal(p.top?.weight, 110)
    assert.equal(p.preDeloadKg, 120, 'возврат — к тому, что поднимал, а не выше')
    assert.equal(p.raise, null)
  })

  it('4. боль: снижение и заморозка роста', () => {
    const p = prescribe({
      grid: stack(5),
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([40, 12, 'on_target'], [40, 12, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: true,
    })
    assert.equal(p.source, 'pain_backoff')
    assert.equal(p.top?.weight, 35)
    assert.equal(p.raise, null, 'цель закрыта, но после боли не предлагаем')
  })
})

describe('авторегуляция внутри упражнения', () => {
  const grid = stack(5)

  it('«легко» держит вес и предлагает ступень', () => {
    const r = nextSet({ currentKg: 50, feedback: 'easy', grid })
    assert.equal(r.weight.weight, 50)
    assert.equal(r.raise?.weight.weight, 55)
  })

  it('на самом тяжёлом весе предлагать нечего', () => {
    const r = nextSet({ currentKg: 200, feedback: 'easy', grid })
    assert.equal(r.weight.weight, 200)
    assert.equal(r.raise, null)
  })

  it('«в точку» держит вес', () => {
    const r = nextSet({ currentKg: 50, feedback: 'on_target', grid })
    assert.equal(r.weight.weight, 50)
    assert.equal(r.raise, null)
  })

  it('«на пределе» держит вес и предупреждает', () => {
    const r = nextSet({ currentKg: 50, feedback: 'limit', grid })
    assert.equal(r.weight.weight, 50)
    assert.ok(r.note)
  })

  it('«не добил» снимает ступень', () => {
    assert.equal(nextSet({ currentKg: 50, feedback: 'failed', grid }).weight.weight, 45)
  })

  it('боль останавливает упражнение', () => {
    const r = nextSet({ currentKg: 50, feedback: 'on_target', grid, pain: true })
    assert.equal(r.action, 'stop_or_reduce')
    assert.equal(r.weight.weight, 40, 'минус две ступени')
  })
})

describe('граничные случаи', () => {
  it('без истории просит ввести вес руками', () => {
    const p = prescribe({
      grid: stack(5),
      repMin: 8,
      repMax: 12,
      lastSessionSets: [],
      daysSinceMuscle: null,
      painRecent: false,
    })
    assert.equal(p.source, 'manual')
    assert.equal(p.top, null)
  })

  it('перерыв больше 90 дней обнуляет историю', () => {
    const p = prescribe({
      grid: stack(5),
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([80, 10, 'on_target']),
      daysSinceMuscle: 200,
      painRecent: false,
    })
    assert.equal(p.source, 'manual')
    assert.equal(p.top, null, 'вес полугодовой давности — не ориентир')
  })

  it('на грубой сетке маленький откат не выражается и вес остаётся прежним', () => {
    // Шаг 20 кг при рабочих 100: −5% это 95, а на сетке есть только 80 и 100.
    // Округлить вниз значило бы срезать 20% вместо 5%. Честнее оставить 100:
    // один подход с фидбеком «легко» и так вернул бы вес обратно.
    const p = prescribe({
      grid: stack(20, 20),
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([100, 10, 'on_target']),
      daysSinceMuscle: 14,
      painRecent: false,
    })
    assert.equal(p.top?.weight, 100)
  })

  it('на той же сетке крупный откат срабатывает', () => {
    // 60 дней это −15%, то есть 15 кг — больше половины шага, сетка это выражает.
    const p = prescribe({
      grid: stack(20, 20),
      repMin: 8,
      repMax: 12,
      lastSessionSets: sets([100, 10, 'on_target']),
      daysSinceMuscle: 60,
      painRecent: false,
    })
    assert.equal(p.top?.weight, 80)
  })

  it('инвариант: откат никогда не поднимает вес выше прежнего рабочего', () => {
    for (const step of [2.5, 5, 10, 20]) {
      for (const base of [20, 47.5, 60, 100, 140]) {
        for (const days of [12, 25, 50, 89]) {
          const grid = stack(step, step)
          const start = snapKg(base, grid, 'nearest').weightKg
          const p = prescribe({
            grid,
            repMin: 8,
            repMax: 12,
            lastSessionSets: sets([start, 10, 'on_target']),
            daysSinceMuscle: days,
            painRecent: false,
          })
          assert.ok(
            p.top!.weightKg <= start + 1e-9,
            `шаг ${step}, вес ${start}, пауза ${days} -> ${p.top!.weight}`,
          )
        }
      }
    }
  })
})

describe('рампа', () => {
  /** CityFit Westfield: от 1 до 10 через 1, дальше через 2 до 40. */
  const cityfitDumbbells: WeightGrid = {
    units: 'kg',
    ladder: [
      ...Array.from({ length: 10 }, (_, i) => i + 1),
      ...Array.from({ length: 15 }, (_, i) => 12 + i * 2),
    ],
  }

  const olympicBar: WeightGrid = { units: 'kg', step: 2.5, barWeight: 20, max: 200 }

  it('подводка на удобных блинах, потом три рабочих подхода одним весом', () => {
    // Живой жим: рабочие 90 на 8-10, подводка гриф / по десятке / по двадцатке /
    // плюс ещё десятка. Грубый шаг 20 кладёт ступени ровно на эти блины,
    // хотя доли считаются от рабочего веса и поедут вместе с ним.
    const bar: WeightGrid = { units: 'kg', step: 2.5, rampStep: 20, barWeight: 20, max: 200 }
    const p = prescribe({
      grid: bar,
      repMin: 8,
      repMax: 10,
      sets: 3,
      leadKg: [20, 40, 60, 80],
      lastSessionSets: sets([90, 9, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })

    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [20, 40, 60, 80, 90, 90, 90],
    )
    assert.deepEqual(
      p.sets.map((s) => s.role),
      ['ramp', 'ramp', 'ramp', 'ramp', 'working', 'working', 'working'],
    )
    assert.deepEqual(
      p.sets.map((s) => s.reps[1]),
      [10, 10, 10, 10, 10, 10, 10],
      'повторы на подводке те же, что в упражнении',
    )
  })

  it('проценты считаются от рабочего веса и ложатся на грубый шаг', () => {
    const bar: WeightGrid = { units: 'kg', step: 5, rampStep: 20, barWeight: 20, max: 200 }
    const p = prescribe({
      grid: bar,
      repMin: 8,
      repMax: 10,
      sets: 3,
      leadPercents: [0.6, 0.8],
      lastSessionSets: sets([100, 9, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [60, 80, 100, 100, 100],
    )
  })

  it('проценты едут за рабочим весом, килограммы стоят на месте', () => {
    const stackGrid = stack(5)
    const base = {
      grid: stackGrid,
      repMin: 10,
      repMax: 12,
      sets: 3,
      daysSinceMuscle: 7,
      painRecent: false,
    }
    const now = prescribe({
      ...base,
      leadPercents: [0.6, 0.8],
      lastSessionSets: sets([75, 11, 'on_target']),
    })
    const later = prescribe({
      ...base,
      leadPercents: [0.6, 0.8],
      lastSessionSets: sets([90, 11, 'on_target']),
    })
    assert.deepEqual(
      now.sets.filter((s) => s.role === 'ramp').map((s) => s.weight.weight),
      [45, 60],
    )
    assert.deepEqual(
      later.sets.filter((s) => s.role === 'ramp').map((s) => s.weight.weight),
      [55, 70],
      'подводка поехала за рабочим весом, руками её не трогали',
    )

    const fixed = prescribe({
      ...base,
      leadKg: [45, 60],
      lastSessionSets: sets([90, 11, 'on_target']),
    })
    assert.deepEqual(
      fixed.sets.filter((s) => s.role === 'ramp').map((s) => s.weight.weight),
      [45, 60],
      'килограммы названы человеком и остаются на месте',
    )
  })

  it('килограммы не округляются грубым шагом подводки', () => {
    // Грубый шаг 20 существует, чтобы вычисленные проценты ложились на удобные
    // блины. Введённые руками 90 он превратил бы в 80 — а 90 собирается ровно
    // так же легко, человек их для того и назвал.
    const bar: WeightGrid = { units: 'kg', step: 5, rampStep: 20, barWeight: 20, max: 200 }
    const p = prescribe({
      grid: bar,
      repMin: 8,
      repMax: 10,
      sets: 3,
      leadKg: [60, 90],
      lastSessionSets: sets([105, 9, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.filter((s) => s.role === 'ramp').map((s) => s.weight.weight),
      [60, 90],
    )
  })

  it('подводка едет вместе с рабочим весом, оставаясь на тех же блинах', () => {
    const bar: WeightGrid = { units: 'kg', step: 2.5, rampStep: 20, barWeight: 20, max: 200 }
    const p = prescribe({
      grid: bar,
      repMin: 8,
      repMax: 10,
      sets: 3,
      leadKg: [20, 40, 60, 80],
      lastSessionSets: sets([100, 9, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.filter((s) => s.role === 'ramp').map((s) => s.weight.weight),
      [20, 40, 60, 80],
      'рабочий вес вырос до 100, а подводка осталась собираемой из тех же блинов',
    )
  })

  it('без подводки упражнение начинается сразу с рабочего веса', () => {
    const p = prescribe({
      grid: stack(5),
      repMin: 10,
      repMax: 12,
      sets: 4,
      lastSessionSets: sets([50, 11, 'on_target']),
      daysSinceMuscle: 3,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [50, 50, 50, 50],
    )
    assert.ok(p.sets.every((s) => s.role === 'working'))
  })

  it('воспроизводит реальный жим лёжа: гриф, 60, 80, 90, 100', () => {
    const p = prescribe({
      sets: 1,
      grid: olympicBar,
      repMin: 5,
      repMax: 6,
      leadKg: [20, 60, 80, 90],
      // пять повторов при цели шесть: диапазон не закрыт, вес держим
      lastSessionSets: sets([100, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })

    assert.equal(p.top?.weight, 100)
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [20, 60, 80, 90, 100],
    )
    assert.deepEqual(
      p.sets.map((s) => s.reps[1]),
      [6, 6, 6, 6, 6],
      'цель повторов одна на упражнение: подводящий отличается весом, а не целью',
    )
    assert.equal(workingOf(p).length, 1, 'в рампе рабочий подход один — верхний')
    assert.equal(rampOf(p).length, 4)
    assert.equal(workingOf(p)[0].weight.weight, 100)
  })

  it('воспроизводит жим гантелей 45°: 22, 26, 32, 36', () => {
    const p = prescribe({
      sets: 1,
      grid: cityfitDumbbells,
      repMin: 10,
      repMax: 12,
      leadKg: [22, 26, 32],
      lastSessionSets: sets([36, 10, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })

    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [22, 26, 32, 36],
    )
  })

  it('не предлагает гантелей вне ряда зала', () => {
    const p = prescribe({
      sets: 1,
      grid: cityfitDumbbells,
      repMin: 10,
      repMax: 12,
      leadKg: [16, 21, 26],
      lastSessionSets: sets([30, 12, 'easy']),
      daysSinceMuscle: 5,
      painRecent: false,
    })
    for (const s of p.sets) {
      assert.ok(
        cityfitDumbbells.ladder!.includes(s.weight.weight),
        `${s.weight.weight} кг в ряду нет`,
      )
    }
  })

  it('выбрасывает ступени, схлопнувшиеся на грубой сетке', () => {
    const p = prescribe({
      sets: 1,
      grid: stack(20, 20),
      repMin: 8,
      repMax: 12,
      leadKg: [80, 85, 90],
      lastSessionSets: sets([100, 10, 'on_target']),
      daysSinceMuscle: 5,
      painRecent: false,
    })
    const weights = p.sets.map((s) => s.weight.weight)
    assert.deepEqual(weights, [...new Set(weights)], 'повторяющихся ступеней быть не должно')
    assert.equal(weights[weights.length - 1], 100)
  })

  it('проваленный подводящий отменяет верхний подход', () => {
    const p = prescribe({
      sets: 1,
      grid: olympicBar,
      repMin: 5,
      repMax: 6,
      leadKg: [60, 80, 90],
      lastSessionSets: sets([100, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    const r = capRamp({ sets: p.sets, doneIndex: 1, feedback: 'failed', grid: olympicBar })
    assert.deepEqual(r.remaining, [])
    assert.ok(r.note)
  })

  it('подводящий на пределе срезает верх, но рабочий подход остаётся', () => {
    const p = prescribe({
      sets: 1,
      grid: olympicBar,
      repMin: 5,
      repMax: 6,
      leadKg: [60, 80, 90],
      lastSessionSets: sets([100, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    // подводящий 80 дался на пределе -> выше 82.5 сегодня не идём
    const r = capRamp({ sets: p.sets, doneIndex: 1, feedback: 'limit', grid: olympicBar })
    const last = r.remaining[r.remaining.length - 1]
    assert.equal(last.role, 'working', 'без рабочего подхода прогрессии не за что зацепиться')
    assert.ok(last.weight.weight <= 82.5, `получили ${last.weight.weight}`)
    assert.ok(r.remaining.every((s) => s.weight.weight <= 82.5))
    assert.ok(r.note)
  })

  it('поднял 32 при рабочих 30 — срезать нечего, и о срезе не сказано', () => {
    const grid: WeightGrid = { units: 'kg', step: 2, min: 8 }
    const at = (role: 'ramp' | 'working', kg: number): Prescription['sets'][number] => ({
      role,
      weight: snapKg(kg, grid, 'nearest'),
      reps: [10, 12],
    })
    const plan = [at('ramp', 32), at('working', 30), at('working', 30)]
    const r = capRamp({ sets: plan, doneIndex: 0, feedback: 'limit', grid })
    assert.deepEqual(r.remaining, plan.slice(1))
    assert.equal(r.note, undefined)
  })
})

describe('повторы перевешивают кнопку', () => {
  const grid = stack(5)

  it('«в точку» выше цели держит вес и предлагает прибавить', () => {
    // Реальный случай: 50 × 15 при цели 10-12, нажато «в точку».
    // Пятнадцать повторов при цели двенадцать — это лёгкий вес, а не «в точку».
    const r = nextSet({ currentKg: 50, feedback: 'on_target', grid, reps: 15, repMax: 12 })
    assert.equal(r.weight.weight, 50)
    assert.equal(r.raise?.weight.weight, 55)
    assert.equal(r.raise?.reason, 'Вышло 15 при цели 12')
  })

  it('«в точку» ровно на верхе диапазона держит вес', () => {
    // Рабочие подходы делаются одним весом, чтобы их можно было сравнить
    // между собой. О прибавке за закрытую цель спросит межсессионная прогрессия,
    // и спросит один раз, а не дважды за ту же работу.
    const r = nextSet({ currentKg: 50, feedback: 'on_target', grid, reps: 12, repMax: 12 })
    assert.equal(r.weight.weight, 50)
    assert.equal(r.raise, null)
  })

  it('«в точку» внутри диапазона держит вес', () => {
    const r = nextSet({ currentKg: 50, feedback: 'on_target', grid, reps: 11, repMax: 12 })
    assert.equal(r.weight.weight, 50)
  })

  it('«на пределе» держит вес даже при закрытом верхе', () => {
    // Запаса не было — значит вес по делу, просто диапазон подобран широко.
    const r = nextSet({ currentKg: 50, feedback: 'limit', grid, reps: 15, repMax: 12 })
    assert.equal(r.weight.weight, 50)
    assert.equal(r.raise, null)
  })

  it('без данных о повторах ведёт себя как раньше', () => {
    const r = nextSet({ currentKg: 50, feedback: 'on_target', grid })
    assert.equal(r.weight.weight, 50)
  })
})

describe('провал выводится из повторов, а не из кнопки', () => {
  const grid = stack(5)

  it('недобор с ответом «на пределе» снимает ступень', () => {
    const r = nextSet({
      currentKg: 50,
      feedback: 'limit',
      grid,
      reps: 7,
      repMin: 10,
      repMax: 12,
    })
    assert.equal(r.weight.weight, 45)
    assert.ok(r.note)
  })

  it('недобор с ответом «легко» вес не трогает вниз', () => {
    // Прервался сам: очередь, время, конец тренировки. Вес тут ни при чём.
    const r = nextSet({
      currentKg: 50,
      feedback: 'easy',
      grid,
      reps: 7,
      repMin: 10,
      repMax: 12,
    })
    assert.equal(r.weight.weight, 50)
  })

  it('недобор с ответом «в точку» тоже снимает ступень', () => {
    const r = nextSet({
      currentKg: 50,
      feedback: 'on_target',
      grid,
      reps: 7,
      repMin: 10,
      repMax: 12,
    })
    assert.equal(r.weight.weight, 45)
  })

  it('старая запись с кнопкой «не добил» по-прежнему читается', () => {
    assert.equal(isFailed({ weightKg: 50, reps: 12, feedback: 'failed' }, 10), true)
  })
})

describe('грубый шаг для подводящих', () => {
  // Штанга: прогрессия по 2.5, подводящие округляются до пятёрки.
  const bar: WeightGrid = { units: 'kg', step: 2.5, rampStep: 5, barWeight: 20, max: 200 }

  const plan = (topKg: number) =>
    prescribe({
      sets: 1,
      grid: bar,
      repMin: 5,
      repMax: 6,
      leadKg: [20, 60, 80, 90],
      // пять повторов при цели шесть: диапазон не закрыт, верх остаётся
      lastSessionSets: sets([topKg, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })

  it('подводящие идут по пятёркам, рабочий сохраняет точность', () => {
    const p = plan(102.5)
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [20, 60, 80, 90, 102.5],
      'вешать 82.5 ради разминки — возня с блинами по 1.25 на сторону',
    )
  })

  it('вычисленная ступень ложится на ближайшую пятёрку', () => {
    // 63 и 81 — это 63 % и 81 % от сотни; грубый шаг доводит их до блинов.
    const p = prescribe({
      sets: 1,
      grid: bar,
      repMin: 5,
      repMax: 6,
      leadPercents: [0.63, 0.81],
      lastSessionSets: sets([100, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [65, 80, 100],
    )
  })

  it('а названная руками ступень остаётся как названа', () => {
    const p = prescribe({
      sets: 1,
      grid: bar,
      repMin: 5,
      repMax: 6,
      leadKg: [62.5, 82.5],
      lastSessionSets: sets([100, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [62.5, 82.5, 100],
      'мелкий шаг железки это позволяет — грубый нужен только вычислениям',
    )
  })

  it('прогрессия по-прежнему идёт мелким шагом', () => {
    // Закрыл верх диапазона -> предлагаем +2.5, а не +5.
    const p = prescribe({
      sets: 1,
      grid: bar,
      repMin: 5,
      repMax: 6,
      leadKg: [60],
      lastSessionSets: sets([100, 6, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.equal(p.raise?.weight.weight, 102.5)
  })

  it('без rampStep подводка округляется обычным, мелким шагом', () => {
    const fine: WeightGrid = { units: 'kg', step: 2.5, barWeight: 20, max: 200 }
    const p = prescribe({
      sets: 1,
      grid: fine,
      repMin: 5,
      repMax: 6,
      leadKg: [63, 81],
      lastSessionSets: sets([100, 5, 'on_target']),
      daysSinceMuscle: 7,
      painRecent: false,
    })
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [62.5, 80, 100],
      'та же подводка на мелкой сетке ложится точнее, чем на грубой',
    )
  })

  it('подводка тяжелее рабочего веса отбрасывается', () => {
    // После отката за паузу рабочий вес просел ниже верхней ступени —
    // подводить уже не к чему.
    const p = prescribe({
      sets: 3,
      grid: bar,
      repMin: 8,
      repMax: 10,
      leadKg: [60, 80],
      lastSessionSets: sets([85, 9, 'on_target']),
      daysSinceMuscle: 30,
      painRecent: false,
    })
    assert.equal(p.top?.weight, 77.5, 'минус 10% за месяц простоя: 85 -> 76.5 -> 77.5')
    assert.deepEqual(
      p.sets.map((s) => s.weight.weight),
      [60, 77.5, 77.5, 77.5],
      'ступень 80 отброшена: она тяжелее сегодняшнего рабочего веса',
    )
  })
})

describe('список достижимых весов', () => {
  it('для гантелей отдаёт ряд как есть', () => {
    const grid: WeightGrid = { units: 'kg', ladder: [2, 4, 6, 8, 10] }
    assert.deepEqual(gridOptions(grid), [2, 4, 6, 8, 10])
  })

  it('для стека перечисляет от минимума до максимума', () => {
    assert.deepEqual(gridOptions(stack(5, 5, 30)), [5, 10, 15, 20, 25, 30])
  })

  it('для штанги начинает с грифа', () => {
    const bar: WeightGrid = { units: 'kg', step: 2.5, barWeight: 20, max: 30 }
    assert.deepEqual(gridOptions(bar), [20, 22.5, 25, 27.5, 30])
  })

  it('в списке нет весов вне сетки', () => {
    for (const w of gridOptions(stack(5, 5, 200))) {
      assert.equal(w % 5, 0, `${w} не кратен шагу`)
    }
  })

  it('при длинном списке даёт окно вокруг текущего веса', () => {
    const opts = gridOptions(stack(1, 1, 5000), { around: 100, limit: 20 })
    assert.equal(opts.length, 20)
    assert.ok(opts.includes(100), 'текущий вес обязан быть в списке')
  })

  it('без потолка строит окно от текущего веса', () => {
    const grid: WeightGrid = { units: 'kg', step: 5, min: 5 }
    const opts = gridOptions(grid, { around: 60, limit: 10 })
    assert.equal(opts.length, 10)
    assert.ok(opts.includes(60))
  })

  it('при неизвестной сетке отдаёт пусто — остаётся ввод руками', () => {
    assert.deepEqual(gridOptions({ units: 'kg' }), [])
  })
})

describe('между тренировками решают повторы, а не кнопка', () => {
  it('закрыл диапазон во всех подходах — повод есть, даже если было тяжело', () => {
    // Реальный случай: 15, 15, 15 при цели 15, последний «на пределе».
    // Верхняя граница диапазона почти всегда ощущается предельной —
    // иначе прогресс невозможен в принципе.
    assert.equal(
      interSessionDelta(
        sets([14, 15, 'on_target'], [14, 15, 'on_target'], [14, 15, 'limit']),
        13,
        15,
      ),
      1,
    )
  })

  it('не закрыл диапазон — держим, как бы легко ни было', () => {
    assert.equal(
      interSessionDelta(sets([14, 14, 'easy'], [14, 15, 'easy'], [14, 13, 'easy']), 13, 15),
      0,
    )
  })

  it('провал первого подхода снижает вес, хвоста — нет', () => {
    assert.equal(
      interSessionDelta(sets([14, 9, 'limit'], [14, 15, 'on_target']), 13, 15),
      -1,
      'первый подход ниже диапазона — вес не по силам',
    )
    assert.equal(
      interSessionDelta(
        sets([14, 15, 'on_target'], [14, 15, 'on_target'], [14, 9, 'limit']),
        13,
        15,
      ),
      1,
      'просадка третьего подхода — усталость, а не повод стоять на месте',
    )
  })

  it('половина провалена — вниз', () => {
    assert.equal(interSessionDelta(sets([14, 9, 'limit'], [14, 15, 'on_target']), 13, 15), -1)
  })
})

describe('работа со своим весом', () => {
  // Турник, на который иногда вешают блины: ноль — это без отягощения.
  const barWithPlates: WeightGrid = { units: 'kg', step: 2.5, min: 0, max: 40 }

  it('ноль входит в список достижимых весов', () => {
    const opts = gridOptions(barWithPlates)
    assert.equal(opts[0], 0)
    assert.ok(opts.includes(2.5))
  })

  it('от нуля растём на ступень', () => {
    assert.equal(stepKg(0, barWithPlates, 1).weight, 2.5)
  })

  it('ниже нуля не уходим', () => {
    assert.equal(stepKg(0, barWithPlates, -1).weight, 0)
  })

  it('без сетки вес остаётся нулём, расти можно только в повторах', () => {
    const pure: WeightGrid = { units: 'kg' }
    assert.deepEqual(gridOptions(pure), [], 'сетки нет — остаётся ручной ввод')
    assert.equal(stepKg(0, pure, 1).weight, 0)
    assert.equal(snapKg(0, pure, 'nearest').weight, 0)
  })

  it('план на нулевом весе строится', () => {
    const p = prescribe({
      grid: barWithPlates,
      repMin: 6,
      repMax: 8,
      sets: 3,
      lastSessionSets: sets([0, 7, 'limit']),
      daysSinceMuscle: 4,
      painRecent: false,
    })
    assert.equal(p.top?.weight, 0)
    assert.equal(p.sets.length, 3)
  })
})
