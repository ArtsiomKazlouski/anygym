import Link from 'next/link'
import type { setLogs } from '@/db/schema'
import { gridOptions } from '@/lib/engine'
import { unitsLabel } from '@/lib/units'
import type { ItemPlan } from '@/lib/session/plan'
import { SubmitButton } from '@/components/submit-button'
import { WeightField } from '@/components/weight-field'
import { buttonStyles } from '@/components/ui/button'
import { MinorDisclosure } from '@/components/ui/disclosure'
import { Field, Input, Select, formStyles } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'
import { Notice } from '@/components/ui/surface'
import {
  addSet,
  deferItem,
  deleteSet,
  finishItem,
  focusItem,
  logSet,
  pickModel,
  removeSessionItem,
} from '@/lib/session/actions'

type Logged = typeof setLogs.$inferSelect

type Model = { id: string; name: string; locationNote: string | null }

type Row = {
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

const ROLE_LABEL = {
  warmup: 'разминка',
  ramp: 'подводящий',
  working: 'рабочий',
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

const FEEDBACK_LABEL = {
  easy: 'легко',
  on_target: 'в точку',
  limit: 'на пределе',
  failed: 'не добил',
} as const

/** Рабочий подход: «сколько осталось в запасе». По ответу предложим прибавить или нет. */
const FEEDBACK_WORKING = [
  { value: 'easy', label: 'Легко', hint: 'мог ещё 3+' },
  { value: 'on_target', label: 'В точку', hint: 'ещё 1–2' },
  { value: 'limit', label: 'На пределе', hint: 'без запаса' },
] as const

/**
 * Подводящий подход обязан быть лёгким — спрашивать про запас бессмысленно.
 * Вопрос здесь один: идём к запланированному верху или срезаем. Подписи
 * называют последствие, а не ощущение.
 */
const FEEDBACK_RAMP = [
  { value: 'on_target', label: 'По плану', hint: 'идём к верху' },
  { value: 'limit', label: 'Тяжелее, чем ждал', hint: 'верх срежем' },
] as const

/** Подписи частей плана. Подводка и работа — разные числа, и видно, где граница. */
const GROUP_LABEL = { warmup: 'Разминка', ramp: 'Подводка', working: 'Работа' } as const

const titleOf = (row: Row) => row.exercise?.name ?? 'Упражнение удалено'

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

/**
 * Текущее упражнение.
 *
 * Порядок внутри — порядок действий: что делаем, как настроить, какой вес,
 * записать. Уже записанное стоит под формой: на него смотрят реже, а над
 * формой оно с каждым подходом сдвигало бы кнопки вниз, за край экрана.
 */
export function CurrentItem({
  row,
  logged,
  plan,
  models,
  muscleTitle,
}: {
  row: Row
  logged: Logged[]
  plan: ItemPlan | null
  /** Исполнения этого типа, стоящие в зале. Пусто — выбирать не из чего. */
  models: Model[]
  /** Мышечная группа упражнения — подпись под названием. */
  muscleTitle: string
}) {
  const { item } = row
  const setup = Object.entries(plan?.setup ?? {})

  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-4 ring-2 ring-accent">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-title font-semibold text-pretty">{titleOf(row)}</h2>
          <p className="text-caption text-muted">
            {muscleTitle}
            {row.model && models.length > 1 && `, ${row.model.name}`}
          </p>
          {row.templateItem?.note && (
            <p className="mt-1 text-caption text-muted">{row.templateItem.note}</p>
          )}
        </div>
        <div className="-mt-1.5 -mr-2 flex shrink-0 items-center">
          {plan?.modelId && (
            <Link
              href={`/equipment/${plan.modelId}`}
              aria-label="Памятка по тренажёру"
              title="Памятка по тренажёру: настройки, сетка весов, фото"
              className={
                buttonStyles({ variant: 'ghost', size: 'icon' }) +
                ' transition duration-75 active:scale-90'
              }
            >
              <Icon name="info" className="size-6" />
            </Link>
          )}
          <form action={deferItem}>
            <input type="hidden" name="itemId" value={item.id} />
            <SubmitButton variant="ghost" size="sm">
              {logged.length > 0 ? 'Прервали' : 'Занято'}
            </SubmitButton>
          </form>
        </div>
      </div>

      {/*
        На чём делаем сегодня. Передних блоков в зале бывает два, и рычаг
        у них разный — вес с одного на другой не переносится.

        Когда исполнение одно и оно уже проставлено, вопрос не задаётся. Но если
        тренажёр завели в зале уже после начала тренировки, пункт остался без
        него — и кнопку надо показать, даже когда она одна. Иначе упражнение
        встаёт намертво: выбрать нечем, записать нельзя.

        После первого подхода выбор заперт — иначе подходы с одной машины
        оказались бы приписаны другой.
      */}
      {models.length > 0 &&
        logged.length === 0 &&
        (models.length > 1 || !item.equipmentModelId) && (
          <form action={pickModel} className="flex flex-col gap-2">
            <input type="hidden" name="itemId" value={item.id} />
            {models.map((m) => {
              const chosen = m.id === item.equipmentModelId
              return (
                <SubmitButton
                  key={m.id}
                  variant={chosen ? 'tonal' : 'secondary'}
                  size="sm"
                  name="equipmentModelId"
                  value={m.id}
                  aria-pressed={chosen}
                  className="py-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    {m.name}
                    {m.locationNote && (
                      <span className="block text-caption font-normal">{m.locationNote}</span>
                    )}
                  </span>
                  {chosen && <Icon name="check" />}
                </SubmitButton>
              )
            })}
          </form>
        )}

      {models.length === 0 && !item.equipmentModelId && (
        <Notice>
          В этом зале такой тренажёр не заведён — поэтому нет ни веса, ни истории по нему.
          Заведи его в «Залах», и упражнение заработает здесь так же, как в другом зале.
        </Notice>
      )}

      {plan?.photoUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={plan.photoUrl}
          alt=""
          className="max-h-40 w-full rounded-control object-cover"
        />
      )}

      {setup.length > 0 && (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 rounded-control bg-sunken px-3 py-2.5 text-body">
          {setup.map(([k, v]) => (
            <div key={k} className="flex gap-1.5">
              <dt className="text-muted first-letter:uppercase">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {plan && plan.planned.length > 0 && <PlanStrip plan={plan} logged={logged} />}

      {plan?.notes && plan.notes.length > 0 && (
        <ul className="flex flex-col gap-1">
          {plan.notes.map((n) => (
            <li key={n} className="text-caption text-muted">
              {n}
            </li>
          ))}
        </ul>
      )}

      {plan && (plan.current || plan.manualEntry) ? (
        /*
          key обязателен. Поля формы неуправляемые, а defaultValue применяется
          только при первом появлении элемента в DOM: после серверного действия
          React видит тот же select на том же месте и оставляет старое значение.
          Лента плана при этом перерисовывается — и поле расходится с подсказкой
          ровно на один подход. Ключ заставляет пересоздать поля. Предложение
          прибавить тоже в ключе: сделанный выбор не должен переехать на следующий
          подход.
        */
        <SetForm
          key={`${logged.length}-${plan.current?.weight.weight ?? 'manual'}-${plan.raise?.weight.weight ?? ''}`}
          itemId={item.id}
          plan={plan}
          lastReps={logged[logged.length - 1]?.reps ?? null}
        />
      ) : (
        <AfterSets item={item} logged={logged} hasModels={models.length > 0} />
      )}

      {logged.length > 0 && <LoggedSets logged={logged} />}
    </section>
  )
}

/** План подходов: что сделано, что сейчас и что впереди. */
function PlanStrip({ plan, logged }: { plan: ItemPlan; logged: Logged[] }) {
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

/** Записанные подходы: проверить себя и стереть ошибочный. */
function LoggedSets({ logged }: { logged: Logged[] }) {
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

/** Записывать больше нечего: добавить подход или идти дальше. */
function AfterSets({
  item,
  logged,
  hasModels,
}: {
  item: Row['item']
  logged: Logged[]
  hasModels: boolean
}) {
  const message = !item.exerciseId
    ? 'Упражнение удалено из каталога — записывать некуда.'
    : !item.equipmentModelId
      ? hasModels
        ? 'Выбери, на каком тренажёре делаешь.'
        : ''
      : logged.length > 0
        ? `Все подходы записаны — ${logged.length} из ${item.targetSets}.`
        : 'Подходов в плане нет.'

  return (
    <>
      {message && <p className="text-body text-muted">{message}</p>}
      {item.exerciseId && item.equipmentModelId && (
        <div className="grid grid-cols-2 gap-3">
          <form action={addSet} className="grid">
            <input type="hidden" name="itemId" value={item.id} />
            <SubmitButton variant="secondary">Ещё подход</SubmitButton>
          </form>
          <form action={finishItem} className="grid">
            <input type="hidden" name="itemId" value={item.id} />
            <SubmitButton>Дальше</SubmitButton>
          </form>
        </div>
      )}
    </>
  )
}

function SetForm({
  itemId,
  plan,
  lastReps,
}: {
  itemId: string
  plan: ItemPlan
  lastReps: number | null
}) {
  const current = plan.current
  const role = current?.role ?? 'working'
  // Фидбек спрашиваем и на подводящих: по нему срезается остаток рампы.
  // На разминке не спрашиваем — она ни на что не влияет.
  const wantsFeedback = role !== 'warmup'
  const repHi = (current?.reps ?? [plan.repMin, plan.repMax])[1]
  // В цели показываем одно число — верх диапазона. Нижняя граница выводится
  // приложением и всплывает только в пояснении, когда вес снижается.
  const repTarget = `${repHi}`
  const weightLabel = `Вес, ${unitsLabel(current?.weight.units ?? plan.grid.units)}`

  // Вес выбирается барабаном из того, что на этой железке физически есть:
  // список строится из той же сетки, что и подсказки движка, поэтому
  // несуществующий вес выбрать невозможно.
  const weights = gridOptions(plan.grid, { around: current?.weight.weightKg })
  const repChoices = Array.from({ length: Math.max(30, repHi + 10) }, (_, i) => i + 1)

  const answers = role === 'ramp' ? FEEDBACK_RAMP : FEEDBACK_WORKING

  return (
    <form action={logSet} className={formStyles}>
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="kind" value={role} />
      <input type="hidden" name="prescribedKg" value={current?.weight.weightKg ?? ''} />
      <input type="hidden" name="source" value={plan.prescription.source} />

      {plan.manualEntry && (
        <Notice>
          Веса по этому упражнению я ещё не знаю. Поставь сам и запиши подход — дальше буду
          вести сам, и в следующий раз вспомню.
        </Notice>
      )}

      <div className="grid grid-cols-[3fr_2fr] gap-3">
        {weights.length > 0 ? (
          <WeightField
            label={weightLabel}
            options={weights}
            current={current?.weight.weight ?? null}
            raise={plan.raise}
          />
        ) : (
          // Сетка железки неизвестна — остаётся ввод руками.
          <Field label={weightLabel}>
            <Input
              figure
              name="weight"
              type="number"
              inputMode="decimal"
              step="0.5"
              required
              placeholder="—"
              defaultValue={current?.weight.weight ?? ''}
            />
          </Field>
        )}
        <Field label={`Повторы, цель ${repTarget}`}>
          {/* Сколько вышло в прошлом подходе — вероятнее, чем верх диапазона. */}
          <Select figure name="reps" required defaultValue={lastReps ?? repHi}>
            {repChoices.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {wantsFeedback ? (
        <div className="flex flex-col gap-1.5">
          <p id={`feedback-${itemId}`} className="text-caption font-medium text-muted">
            {role === 'ramp'
              ? 'Подводящий. Идём дальше по плану?'
              : 'Сколько осталось в запасе?'}
          </p>
          {/* Ответы равноправны, поэтому одинаковы. В ряд, а не столбиком:
              все помещаются на экран вместе с весом. */}
          <div
            role="group"
            aria-labelledby={`feedback-${itemId}`}
            className={'grid gap-2 ' + (role === 'ramp' ? 'grid-cols-2' : 'grid-cols-3')}
          >
            {answers.map((f) => (
              <SubmitButton
                key={f.value}
                variant="tonal"
                name="feedback"
                value={f.value}
                className="min-h-16 flex-col !gap-0 !px-1.5"
              >
                <span className="text-body">{f.label}</span>
                <span className="text-caption font-normal text-muted">{f.hint}</span>
              </SubmitButton>
            ))}
          </div>
        </div>
      ) : (
        <SubmitButton>Записал</SubmitButton>
      )}

      <MinorDisclosure label="Было больно">
        <Field
          label="Где именно"
          hint="Заполни поле и нажми любую кнопку выше — подход запишется с отметкой. Прогрессия по этому упражнению встанет на паузу."
        >
          <Input name="painZone" placeholder="Плечо, поясница…" />
        </Field>
      </MinorDisclosure>
    </form>
  )
}
