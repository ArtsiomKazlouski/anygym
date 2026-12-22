import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { EquipmentIcon } from '@/components/equipment-icon'
import { SubmitButton } from '@/components/submit-button'
import { AddDisclosure, DisclosureRow, HintMore } from '@/components/ui/disclosure'
import { Field, Input, Select, formStyles } from '@/components/ui/field'
import { Page, PageHeader } from '@/components/ui/page'
import { Empty, List, RowText } from '@/components/ui/surface'
import { createExerciseOn, updateExercise } from '@/lib/equipment/actions'
import {
  allExercises,
  allTypes,
  exercisesPerMuscle,
  lastWorkingSets,
} from '@/lib/equipment/queries'
import { MuscleSelect } from '@/components/muscle-select'
import { LeadInField } from '@/components/lead-in-field'
import { muscleTitle } from '@/lib/muscles'
import { unitsLabel } from '@/lib/units'

export default async function ExercisesPage() {
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) redirect('/signin')

  const [list, lastSets, types, counts] = await Promise.all([
    allExercises(userId),
    lastWorkingSets(userId),
    allTypes(userId),
    exercisesPerMuscle(userId),
  ])
  const day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' })

  return (
    <Page nav="/exercises">
      <PageHeader
        title="Упражнения"
        description="Цель повторов и рабочий вес одинаковы в любом плане и в любом зале."
      />

      <div className="flex flex-col gap-3">
        {list.length === 0 ? (
          <Empty>Упражнений пока нет — заведи первое.</Empty>
        ) : (
          <List>
            {list.map((e) => {
              const last = lastSets.get(e.id)
              return (
                <DisclosureRow
                  key={e.id}
                  summary={
                    <>
                      <EquipmentIcon kind={e.typeKind} className="size-6 shrink-0 text-muted" />
                      <RowText
                        title={e.name}
                        subtitle={`${e.typeName}, ${muscleTitle(e.muscleGroup).toLowerCase()}`}
                      />
                      <span className="shrink-0 text-right tabular-nums">
                        {last && (
                          <span className="block text-body font-semibold">
                            {last.weight} {unitsLabel(last.units)}
                          </span>
                        )}
                        <span className="block text-caption text-muted">
                          {e.targetReps} повт
                        </span>
                      </span>
                    </>
                  }
                >
                  <form
                    key={`${e.name}-${e.muscleGroup}-${e.targetReps}-${e.leadKg}-${e.leadPercents}`}
                    action={updateExercise}
                    className={formStyles}
                  >
                    <input type="hidden" name="exerciseId" value={e.id} />
                    <Field label="Название">
                      <Input name="name" required defaultValue={e.name} />
                    </Field>
                    <Field label="На чём делается">
                      <Select name="equipmentTypeId" required defaultValue={e.typeId}>
                        {types.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                            {t.models > 1 ? ` · ${t.models} исполнения` : ''}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <MuscleSelect counts={counts} defaultValue={e.muscleGroup} />
                    <Field label="Целевые повторы">
                      <Input
                        name="targetReps"
                        inputMode="numeric"
                        defaultValue={e.targetReps}
                      />
                    </Field>
                    <LeadInField item={e} />

                    <p className="text-caption text-muted">
                      {last ? (
                        <>
                          Сейчас по истории:{' '}
                          <b className="font-semibold text-ink">
                            {last.weight} {unitsLabel(last.units)}
                          </b>{' '}
                          ({day.format(last.at)}). Следующий вес движок посчитает по записям.
                        </>
                      ) : (
                        <>
                          Записей ещё нет: первый вес поставишь сам в зале, дальше движок
                          поведёт по истории.
                        </>
                      )}
                    </p>
                    <SubmitButton>Сохранить</SubmitButton>
                    <Link
                      href="/gyms"
                      className="flex min-h-11 items-center justify-center text-center text-caption font-medium text-accent"
                    >
                      Настройки, сетка весов и фото — в разделе «Залы»
                    </Link>
                  </form>
                </DisclosureRow>
              )
            })}
          </List>
        )}

        <AddDisclosure label="Новое упражнение">
          {types.length === 0 ? (
            <p className="text-body text-muted">
              Сначала нужен тренажёр —{' '}
              <Link href="/gyms" className="font-medium text-accent">
                заведи его в разделе «Залы»
              </Link>
              . Упражнение привязано к типу тренажёра, а не к конкретной машине: какая именно
              сегодня — выбирается в зале.
            </p>
          ) : (
            <form action={createExerciseOn} className={formStyles}>
              <Field label="Название">
                <Input name="name" required placeholder="Например «Тяга гантели в наклоне»" />
              </Field>
              <Field label="На чём делается">
                <Select name="equipmentTypeId" required defaultValue="">
                  <option value="" disabled>
                    Выбери тип тренажёра
                  </option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.models > 1 ? ` · ${t.models} исполнения` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <MuscleSelect counts={counts} />
              <Field label="Целевые повторы">
                <Input name="targetReps" inputMode="numeric" defaultValue={12} />
              </Field>
              <LeadInField />
              <HintMore label="Зачем нужна мышечная группа">
                Для отката веса после перерыва и для счёта объёма по тренировке. Замену занятому
                тренажёру приложение не подбирает: на одну группу приходятся разные движения, и
                жим вместо сведения — не замена.
              </HintMore>
              <SubmitButton>Создать</SubmitButton>
            </form>
          )}
        </AddDisclosure>
      </div>
    </Page>
  )
}
