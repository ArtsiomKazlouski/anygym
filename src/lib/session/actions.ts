'use server'

import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db'
import {
  equipmentModels,
  exercises,
  gymEquipment,
  prescriptionSource,
  sessionItems,
  setFeedback,
  setKind,
  setLogs,
  templateItems,
  workoutSessions,
} from '@/db/schema'
import {
  ownedExercise,
  ownedGym,
  ownedSession,
  ownedSessionItem,
  ownedTemplate,
  ownedType,
  requireUser,
} from '@/lib/access'
import { lowestWeight, toKg } from '@/lib/engine'
import { exerciseFrom } from '@/lib/exercises/fields'
import { rangeFromTarget } from '@/lib/exercises/target'
import { num, oneOf, readForm, str, type FormResult } from '@/lib/form'
import { equipmentInGym, modelsOfTypeInGym } from './queries'
import { NO_TEMPLATE } from './template-choice'

const DEFAULT_SETS = 3

/**
 * Обновляет тренировку и главную.
 *
 * Жест «назад» достаёт главную из памяти браузера — без этого там остались бы
 * прошлая тренировка, старый счёт подходов и прошлый зал.
 */
function revalidateSession(sessionId: string) {
  revalidatePath(`/session/${sessionId}`)
  revalidatePath('/')
}

/**
 * Единственное исполнение типа, стоящее в этом зале, — или null, если его там
 * нет вовсе либо их несколько.
 *
 * Когда исполнение одно, выбирать нечего и спрашивать не о чем: ставим сразу.
 * Когда их два, выбор делается в зале, глядя на машину, — приложение угадать
 * не может и не пытается.
 */
async function soleModelInGym(typeId: string, gymId: string): Promise<string | null> {
  const rows = await db
    .select({ id: equipmentModels.id })
    .from(equipmentModels)
    .innerJoin(
      gymEquipment,
      and(eq(gymEquipment.equipmentModelId, equipmentModels.id), eq(gymEquipment.gymId, gymId)),
    )
    .where(and(eq(equipmentModels.typeId, typeId), eq(gymEquipment.isActive, true)))
    .limit(2)
  return rows.length === 1 ? rows[0].id : null
}

/** Записанное сделано; пустой пункт получает статус, который ему назначили. */
const doneIfLogged = (otherwise: 'pending' | 'skipped') =>
  sql`case when exists (
    select 1 from ${setLogs} where ${setLogs.sessionItemId} = ${sessionItems.id}
  ) then 'done'::session_item_status else ${otherwise}::session_item_status end`

/**
 * Делает пункт текущим.
 *
 * Текущий в тренировке один, поэтому прежний возвращается в очередь — но если
 * в нём есть подходы, он сделан, а не «ожидает»: иначе переход по списку стирал
 * бы результат.
 */
async function activate(item: { id: string; sessionId: string }) {
  await db.batch([
    db
      .update(sessionItems)
      .set({ status: doneIfLogged('pending') })
      .where(
        and(
          eq(sessionItems.sessionId, item.sessionId),
          eq(sessionItems.status, 'active'),
          ne(sessionItems.id, item.id),
        ),
      ),
    db.update(sessionItems).set({ status: 'active' }).where(eq(sessionItems.id, item.id)),
  ])
}

async function loggedCount(itemId: string): Promise<number> {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(setLogs)
    .where(eq(setLogs.sessionItemId, itemId))
  return n
}

export async function startSession(formData: FormData) {
  const userId = await requireUser()
  const gym = await ownedGym(userId, str(formData, 'gymId'))
  const choice = str(formData, 'templateId')
  const template = choice === NO_TEMPLATE ? null : await ownedTemplate(userId, choice)

  // Целевые повторы живут на упражнении, поэтому берём их оттуда и кладём
  // в пункт сессии снимком: изменение цели не должно задним числом
  // переписывать уже проведённые тренировки.
  const items = template
    ? await db
        .select({
          item: templateItems,
          targetReps: exercises.targetReps,
          typeId: exercises.equipmentTypeId,
        })
        .from(templateItems)
        .innerJoin(exercises, eq(exercises.id, templateItems.exerciseId))
        .where(eq(templateItems.templateId, template.id))
        .orderBy(templateItems.position)
    : []
  const models = await Promise.all(items.map(({ typeId }) => soleModelInGym(typeId, gym.id)))

  // Одной транзакцией: иначе обрыв связи оставлял бы тренировку без упражнений.
  const id = crypto.randomUUID()
  const insertSession = db
    .insert(workoutSessions)
    .values({ id, userId, gymId: gym.id, templateId: template?.id ?? null })
  if (items.length === 0) {
    await insertSession
  } else {
    await db.batch([
      insertSession,
      db.insert(sessionItems).values(
        items.map(({ item, targetReps }, i) => ({
          sessionId: id,
          position: item.position,
          templateItemId: item.id,
          exerciseId: item.exerciseId,
          equipmentModelId: models[i],
          targetSets: item.sets,
          ...rangeFromTarget(targetReps),
        })),
      ),
    ])
  }

  revalidatePath('/')
  redirect(`/session/${id}`)
}

/**
 * Выбор исполнения, на котором делаем сегодня.
 *
 * Запирается после первого подхода — как когда-то выбор упражнения: подходы,
 * записанные на одну машину, не должны оказаться приписаны другой. Чтобы
 * передумать, надо удалить записанное.
 */
export async function pickModel(formData: FormData) {
  const userId = await requireUser()
  const { item, session } = await ownedSessionItem(userId, str(formData, 'itemId'))
  if (!item.exerciseId) throw new Error('Упражнение не выбрано')
  if ((await loggedCount(item.id)) > 0) {
    throw new Error('Подходы уже записаны — удали их, если нужно сменить тренажёр')
  }

  // Только из того, что предлагает экран: свой, этого типа, стоит в этом зале.
  const exercise = await ownedExercise(userId, item.exerciseId)
  const models = await modelsOfTypeInGym(userId, exercise.equipmentTypeId, session.gymId)
  const model = models.find((m) => m.id === str(formData, 'equipmentModelId'))
  if (!model) throw new Error('Такого тренажёра в этом зале нет')

  await db
    .update(sessionItems)
    .set({ equipmentModelId: model.id })
    .where(eq(sessionItems.id, item.id))
  await activate(item)
  revalidateSession(item.sessionId)
}

/** Числа подхода. Чего железка не умеет, здесь ещё не известно: сетку даёт база. */
function setFrom(formData: FormData) {
  return {
    weight: num(formData, 'weight', 'Вес'),
    reps: num(formData, 'reps', 'Повторы'),
    prescribedWeightKg: num(formData, 'prescribedKg', 'Вес по плану'),
  }
}

export async function logSet(formData: FormData): Promise<FormResult> {
  const userId = await requireUser()
  const { value: fields, error } = readForm(formData, setFrom)
  if (error !== undefined) return { error }
  const { item, session } = await ownedSessionItem(userId, str(formData, 'itemId'))
  if (!item.exerciseId) throw new Error('Упражнение не выбрано')
  if (!item.equipmentModelId) throw new Error('Не выбрано, на чём делаешь')

  const equipment = await equipmentInGym(item.equipmentModelId, session.gymId)
  if (!equipment) throw new Error('Тренажёр не найден')
  const { grid } = equipment

  const kind = oneOf(formData, 'kind', setKind.enumValues) ?? 'working'
  const { weight, reps, prescribedWeightKg } = fields
  if (reps == null || reps < 1) return { error: 'Повторов — не меньше одного' }

  // Границу задаёт железка, а не знак числа. Ноль — это работа со своим весом,
  // а минус тридцать на гравитроне — противовес, который помогает подтянуться.
  // Отвергаем только то, чего машина физически не умеет.
  const lowest = lowestWeight(grid)
  if (weight == null) return { error: 'Поставь вес' }
  if (weight < lowest - 1e-9) return { error: `Наименьший вес здесь — ${lowest}` }

  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${setLogs.position}), -1) + 1` })
    .from(setLogs)
    .where(eq(setLogs.sessionItemId, item.id))

  await db.insert(setLogs).values({
    sessionItemId: item.id,
    position: next,
    kind,
    weight,
    units: grid.units,
    weightKg: toKg(weight, grid.units),
    reps: Math.round(reps),
    // Фидбек собирается и на подводящих: по нему срезается остаток рампы.
    // В прогрессии они всё равно не участвуют — та смотрит только на kind='working'.
    feedback: kind === 'warmup' ? null : oneOf(formData, 'feedback', setFeedback.enumValues),
    painZone: str(formData, 'painZone') || null,
    prescribedWeightKg,
    prescriptionSource: oneOf(formData, 'source', prescriptionSource.enumValues),
  })

  if (item.status === 'pending') await activate(item)
  revalidateSession(item.sessionId)
}

export async function deleteSet(formData: FormData) {
  const userId = await requireUser()
  const [row] = await db
    .select({ id: setLogs.id, sessionId: sessionItems.sessionId })
    .from(setLogs)
    .innerJoin(sessionItems, eq(sessionItems.id, setLogs.sessionItemId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionItems.sessionId))
    .where(and(eq(setLogs.id, str(formData, 'setId')), eq(workoutSessions.userId, userId)))
  if (!row) throw new Error('Подход не найден')

  await db.delete(setLogs).where(eq(setLogs.id, row.id))
  revalidateSession(row.sessionId)
}

/** Пункт для упражнения, которое добавляют на ходу: последним и с обычным числом подходов. */
async function itemOnTheGo(
  session: { id: string; gymId: string },
  exercise: { id: string; equipmentTypeId: string; targetReps: number },
) {
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${sessionItems.position}), -1)` })
    .from(sessionItems)
    .where(eq(sessionItems.sessionId, session.id))

  return {
    sessionId: session.id,
    position: max + 1,
    exerciseId: exercise.id,
    equipmentModelId: await soleModelInGym(exercise.equipmentTypeId, session.gymId),
    targetSets: DEFAULT_SETS,
    ...rangeFromTarget(exercise.targetReps),
  }
}

/** Добавляет упражнение в идущую тренировку, не трогая шаблон. */
export async function addSessionItem(formData: FormData) {
  const userId = await requireUser()
  const session = await ownedSession(userId, str(formData, 'sessionId'))
  const exercise = await ownedExercise(userId, str(formData, 'exerciseId'))

  await db.insert(sessionItems).values(await itemOnTheGo(session, exercise))
  revalidateSession(session.id)
}

/**
 * Заводит упражнение и сразу ставит его в тренировку.
 *
 * Железка выбирается из того, что в этом зале уже известно: у нового
 * оборудования нужны сетка весов, шаг и фото, а это отдельный экран.
 */
export async function createExerciseAndAdd(formData: FormData): Promise<FormResult> {
  const userId = await requireUser()
  const { value: fields, error } = readForm(formData, exerciseFrom)
  if (error !== undefined) return { error }
  const session = await ownedSession(userId, str(formData, 'sessionId'))
  await ownedType(userId, fields.equipmentTypeId)

  const exercise = { id: crypto.randomUUID(), userId, ...fields }
  const item = await itemOnTheGo(session, exercise)
  await db.batch([db.insert(exercises).values(exercise), db.insert(sessionItems).values(item)])
  revalidatePath('/exercises')
  revalidateSession(session.id)
}

/**
 * Убирает пункт из тренировки насовсем.
 *
 * Это же и замена занятого тренажёра: убрать пункт, добавить другое упражнение.
 * Подставлять замену самому приложение не берётся — на одну мышечную группу
 * приходятся разные движения, и жим вместо сведения это не замена.
 *
 * Только пока по пункту ничего не записано: у начатого упражнения есть подходы,
 * и удаление молча стёрло бы их.
 */
export async function removeSessionItem(formData: FormData) {
  const userId = await requireUser()
  const { item } = await ownedSessionItem(userId, str(formData, 'itemId'))
  if ((await loggedCount(item.id)) > 0) {
    throw new Error('По упражнению есть подходы — сначала удали их')
  }

  await db.delete(sessionItems).where(eq(sessionItems.id, item.id))
  revalidateSession(item.sessionId)
}

/** Ещё один подход сверх плана — план пункта растёт на единицу. */
export async function addSet(formData: FormData) {
  const userId = await requireUser()
  const { item } = await ownedSessionItem(userId, str(formData, 'itemId'))

  await db
    .update(sessionItems)
    .set({ extraSets: sql`${sessionItems.extraSets} + 1` })
    .where(eq(sessionItems.id, item.id))
  await activate(item)
  revalidateSession(item.sessionId)
}

/**
 * Переводит внимание на этот пункт.
 *
 * Заменяет и «вернуться к отложенному», и попытки переставлять упражнения
 * местами: к любому можно просто перейти тапом.
 */
export async function focusItem(formData: FormData) {
  const userId = await requireUser()
  const { item, session } = await ownedSessionItem(userId, str(formData, 'itemId'))

  // Пункт мог остаться без тренажёра: его завели в зале уже после старта
  // тренировки. Если исполнение в зале одно — проставляем на месте, нечего
  // спрашивать о том, у чего один ответ.
  if (!item.equipmentModelId && item.exerciseId) {
    const exercise = await ownedExercise(userId, item.exerciseId)
    const sole = await soleModelInGym(exercise.equipmentTypeId, session.gymId)
    if (sole) {
      await db
        .update(sessionItems)
        .set({ equipmentModelId: sole })
        .where(eq(sessionItems.id, item.id))
    }
  }

  await activate(item)
  revalidateSession(item.sessionId)
}

/** Занято: пункт уезжает в конец, к нему предложим вернуться позже. */
export async function deferItem(formData: FormData) {
  const userId = await requireUser()
  const { item } = await ownedSessionItem(userId, str(formData, 'itemId'))

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${sessionItems.position}), 0)` })
    .from(sessionItems)
    .where(eq(sessionItems.sessionId, item.sessionId))

  await db
    .update(sessionItems)
    .set({ status: 'deferred', position: max + 1, deferredCount: item.deferredCount + 1 })
    .where(eq(sessionItems.id, item.id))
  revalidateSession(item.sessionId)
}

export async function finishItem(formData: FormData) {
  const userId = await requireUser()
  const { item } = await ownedSessionItem(userId, str(formData, 'itemId'))

  await db.update(sessionItems).set({ status: 'done' }).where(eq(sessionItems.id, item.id))
  revalidateSession(item.sessionId)
}

/**
 * Удаляет тренировку вместе с подходами — внешние ключи каскадные.
 *
 * Действие необратимое и меняет будущие подсказки: движок считает прогрессию
 * по записанным подходам, и удаление сессии убирает их из истории.
 */
export async function deleteSession(formData: FormData) {
  const userId = await requireUser()
  const session = await ownedSession(userId, str(formData, 'sessionId'))

  await db.delete(workoutSessions).where(eq(workoutSessions.id, session.id))
  revalidatePath('/')
  redirect('/')
}

export async function finishSession(formData: FormData) {
  const userId = await requireUser()
  const session = await ownedSession(userId, str(formData, 'sessionId'))

  // Что записано — сделано, что пусто — пропущено. Раньше незакрытые пункты
  // помечались пропущенными скопом, и упражнение с подходами теряло свой
  // статус только оттого, что по нему не нажали «Дальше».
  await db.batch([
    db
      .update(sessionItems)
      .set({ status: doneIfLogged('skipped') })
      .where(
        and(
          eq(sessionItems.sessionId, session.id),
          inArray(sessionItems.status, ['pending', 'deferred', 'active']),
        ),
      ),
    db
      .update(workoutSessions)
      .set({ endedAt: session.endedAt ?? new Date() })
      .where(eq(workoutSessions.id, session.id)),
  ])

  revalidateSession(session.id)
  redirect('/')
}
