import { redirect } from 'next/navigation'
import { AddExercise } from '@/components/add-exercise'
import { DeleteSession } from '@/components/delete-session'
import { CurrentItem } from '@/components/current-item'
import { ItemRow } from '@/components/item-row'
import { SessionHeader } from '@/components/session-header'
import { Page } from '@/components/ui/page'
import { List } from '@/components/ui/surface'
import { requireUser } from '@/lib/access'
import { dayTimeLong } from '@/lib/dates'
import { exerciseUsage, exercisesPerMuscle } from '@/lib/exercises/queries'
import { byUsage } from '@/lib/exercises/usage'
import {
  exercisesInGym,
  modelsOfTypeInGym,
  sessionWithItems,
  typesInGym,
} from '@/lib/session/queries'
import { buildItemPlan } from '@/lib/session/plan'
import { muscleTitle } from '@/lib/muscles'

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await requireUser()

  const data = await sessionWithItems(userId, id)
  if (!data) redirect('/')

  const [inGym, usage, types, muscleCounts] = await Promise.all([
    exercisesInGym(userId, data.session.gymId),
    exerciseUsage(userId),
    typesInGym(userId, data.session.gymId),
    exercisesPerMuscle(userId),
  ])

  // Что уже стоит в тренировке, второй раз не предлагаем: лишний подход
  // добавляется в самом пункте. Берём из пунктов, а не из упражнений зала:
  // план мог поставить и то, для чего здесь нет тренажёра.
  const added = new Map(
    data.items.flatMap(({ exercise, typeName }) =>
      exercise
        ? [
            [
              exercise.id,
              {
                id: exercise.id,
                name: exercise.name,
                muscleGroup: exercise.muscleGroup,
                modelName: typeName ?? '',
              },
            ] as const,
          ]
        : [],
    ),
  )
  const addable = byUsage(
    inGym.filter((e) => !added.has(e.id)),
    usage,
  )

  // Порядок строго по плану: пункт не должен прыгать по списку от смены статуса.
  // «Занято» и так уводит его в конец, меняя позицию.
  const sorted = [...data.items].sort((a, b) => a.item.position - b.item.position)

  // Текущий — тот, на который переключились; иначе первый несделанный.
  const currentId =
    sorted.find((r) => r.item.status === 'active')?.item.id ??
    sorted.find((r) => r.item.status === 'pending')?.item.id

  const cards = await Promise.all(
    sorted.map(async (row) => {
      const logged = data.logsByItem.get(row.item.id) ?? []
      const isCurrent = row.item.id === currentId

      // Исполнения этого типа, стоящие в зале. Нужны, только пока выбор
      // не сделан или ещё можно передумать: список из одного элемента
      // проставился сам при старте и показывать его незачем.
      const models =
        isCurrent && row.exercise && logged.length === 0
          ? await modelsOfTypeInGym(userId, row.exercise.equipmentTypeId, data.session.gymId)
          : []

      const plan =
        isCurrent && row.item.exerciseId && row.item.equipmentModelId
          ? await buildItemPlan({
              userId,
              gymId: data.session.gymId,
              sessionId: data.session.id,
              exerciseId: row.item.exerciseId,
              equipmentModelId: row.item.equipmentModelId,
              sets: row.item.targetSets,
              repMin: row.item.repMin,
              repMax: row.item.repMax,
              extraSets: row.item.extraSets,
              logged,
            })
          : null

      return {
        row,
        logged,
        isCurrent,
        plan,
        models,
        muscleTitle: row.exercise ? muscleTitle(row.exercise.muscleGroup) : '',
      }
    }),
  )

  // Текущее упражнение — карточка, остальные — списки до и после неё:
  // порядок плана виден, а рамка на экране одна.
  const at = cards.findIndex((c) => c.isCurrent)
  const current = at === -1 ? null : cards[at]
  const before = at === -1 ? cards : cards.slice(0, at)
  const after = at === -1 ? [] : cards.slice(at + 1)

  return (
    <Page>
      <SessionHeader session={data.session} />

      <div className="flex flex-col gap-3">
        {before.length > 0 && (
          <List>
            {before.map((c) => (
              <ItemRow key={c.row.item.id} row={c.row} logged={c.logged} />
            ))}
          </List>
        )}
        {current && <CurrentItem key={current.row.item.id} {...current} />}
        {after.length > 0 && (
          <List>
            {after.map((c) => (
              <ItemRow key={c.row.item.id} row={c.row} logged={c.logged} />
            ))}
          </List>
        )}

        <AddExercise
          sessionId={data.session.id}
          exercises={addable}
          added={[...added.values()]}
          types={types}
          muscleCounts={muscleCounts}
        />
      </div>

      <DeleteSession
        sessionId={data.session.id}
        summary={`${dayTimeLong(data.session.startedAt)}, подходов ${[...data.logsByItem.values()].flat().length}`}
      />
    </Page>
  )
}
