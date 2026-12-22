import Link from 'next/link'
import { titleOf, type Logged, type Row } from '@/components/item-row'
import { LoggedSets } from '@/components/logged-sets'
import { PlanStrip } from '@/components/plan-strip'
import { SetForm } from '@/components/set-form'
import { SubmitButton } from '@/components/submit-button'
import { buttonStyles } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Notice } from '@/components/ui/surface'
import { addSet, deferItem, finishItem, pickModel } from '@/lib/session/actions'
import type { ItemPlan } from '@/lib/session/plan'

type Model = { id: string; name: string; locationNote: string | null }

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
  // Подводка в план не входит, поэтому и в счёт тоже: иначе выходило «5 из 3».
  const working = logged.filter((s) => s.kind === 'working').length
  const message = !item.exerciseId
    ? 'Упражнение удалено из каталога — записывать некуда.'
    : !item.equipmentModelId
      ? hasModels
        ? 'Выбери, на каком тренажёре делаешь.'
        : ''
      : logged.length > 0
        ? `Рабочих подходов записано ${working} из ${item.targetSets + item.extraSets}.`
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
