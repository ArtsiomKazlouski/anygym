'use server'

import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/db'
import {
  equipmentModels,
  exercises,
  gymEquipment,
  sessionItems,
  setLogs,
  templateItems,
  workoutSessions,
} from '@/db/schema'
import { lowestWeight, toKg } from '@/lib/engine'
import type { MuscleCode } from '@/lib/muscles'
import { leadFrom, rangeFromTarget } from '@/lib/templates/parse'
import { resolveGrid } from './grid'

/**
 * Единственное исполнение типа, стоящее в этом зале, — или null, если его там
 * нет вовсе либо их несколько.
 *
 * Когда исполнение одно, выбирать нечего и спрашивать не о чем: ставим сразу.
 * Когда их два, выбор делается в зале, глядя на машину, — приложение угадать
 * не может и не пытается.
 */
async function soleModelInGym(exerciseId: string, gymId: string): Promise<string | null> {
  const rows = await db
    .select({ id: equipmentModels.id })
    .from(exercises)
    .innerJoin(equipmentModels, eq(equipmentModels.typeId, exercises.equipmentTypeId))
    .innerJoin(
      gymEquipment,
      and(eq(gymEquipment.equipmentModelId, equipmentModels.id), eq(gymEquipment.gymId, gymId)),
    )
    .where(and(eq(exercises.id, exerciseId), eq(gymEquipment.isActive, true)))
    .limit(2)
  return rows.length === 1 ? rows[0].id : null
}

async function requireUser() {
  const session = await auth()
  const id = session?.user?.id
  if (!id) redirect('/signin')
  return id
}

/** Проверяет, что пункт принадлежит пользователю, и заодно отдаёт сессию. */
async function ownedItem(userId: string, itemId: string) {
  const [row] = await db
    .select({ item: sessionItems, session: workoutSessions })
    .from(sessionItems)
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionItems.sessionId))
    .where(and(eq(sessionItems.id, itemId), eq(workoutSessions.userId, userId)))
  if (!row) throw new Error('Пункт не найден')
  return row
}

export async function startSession(formData: FormData) {
  const userId = await requireUser()
  const gymId = String(formData.get('gymId') ?? '')
  const templateId = String(formData.get('templateId') ?? '')
  if (!gymId) throw new Error('Не выбран зал')

  const [session] = await db
    .insert(workoutSessions)
    .values({ userId, gymId, templateId: templateId || null })
    .returning()

  if (templateId) {
    // Целевые повторы живут на упражнении, поэтому берём их оттуда и кладём
    // в пункт сессии снимком: изменение цели не должно задним числом
    // переписывать уже проведённые тренировки.
    const items = await db
      .select({ item: templateItems, targetReps: exercises.targetReps })
      .from(templateItems)
      .innerJoin(exercises, eq(exercises.id, templateItems.exerciseId))
      .where(eq(templateItems.templateId, templateId))
      .orderBy(templateItems.position)

    if (items.length > 0) {
      const models = await Promise.all(
        items.map(({ item }) => soleModelInGym(item.exerciseId, gymId)),
      )
      await db.insert(sessionItems).values(
        items.map(({ item, targetReps }, i) => ({
          sessionId: session.id,
          position: item.position,
          templateItemId: item.id,
          exerciseId: item.exerciseId,
          equipmentModelId: models[i],
          targetSets: item.sets,
          ...rangeFromTarget(targetReps ?? DEFAULT_TARGET_REPS),
        })),
      )
    }
  }

  // Жест «назад» достаёт главную из памяти браузера — без этого там остались бы
  // прошлая тренировка и прошлый зал.
  revalidatePath('/')
  redirect(`/session/${session.id}`)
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
  const itemId = String(formData.get('itemId') ?? '')
  const equipmentModelId = String(formData.get('equipmentModelId') ?? '')
  if (!equipmentModelId) throw new Error('Не выбран тренажёр')
  const { item } = await ownedItem(userId, itemId)

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(setLogs)
    .where(eq(setLogs.sessionItemId, item.id))
  if (n > 0) {
    throw new Error('Подходы уже записаны — удали их, если нужно сменить тренажёр')
  }

  await db
    .update(sessionItems)
    .set({ equipmentModelId, status: 'active' })
    .where(eq(sessionItems.id, item.id))

  revalidatePath(`/session/${item.sessionId}`)
}

export async function logSet(formData: FormData) {
  const userId = await requireUser()
  const itemId = String(formData.get('itemId') ?? '')
  const { item, session } = await ownedItem(userId, itemId)
  if (!item.exerciseId) throw new Error('Упражнение не выбрано')
  if (!item.equipmentModelId) throw new Error('Не выбрано, на чём делаешь')

  const kind = String(formData.get('kind') ?? 'working') as 'warmup' | 'ramp' | 'working'
  const weight = Number(formData.get('weight'))
  const reps = Number(formData.get('reps'))
  const feedbackRaw = String(formData.get('feedback') ?? '')
  const painZone = String(formData.get('painZone') ?? '').trim() || null
  const prescribed = formData.get('prescribedKg')
  const source = String(formData.get('source') ?? '') || null

  if (!Number.isFinite(reps) || reps <= 0) throw new Error('Некорректные повторы')

  const [model] = await db
    .select()
    .from(equipmentModels)
    .where(eq(equipmentModels.id, item.equipmentModelId))

  const [instance] = await db
    .select()
    .from(gymEquipment)
    .where(
      and(eq(gymEquipment.gymId, session.gymId), eq(gymEquipment.equipmentModelId, model.id)),
    )

  const grid = resolveGrid(model, instance)

  // Границу задаёт железка, а не знак числа. Ноль — это работа со своим весом,
  // а минус тридцать на гравитроне — противовес, который помогает подтянуться.
  // Отвергаем только то, чего машина физически не умеет.
  if (!Number.isFinite(weight) || weight < lowestWeight(grid) - 1e-9) {
    throw new Error('Некорректный вес')
  }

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
    reps,
    // Фидбек собирается и на подводящих: по нему срезается остаток рампы.
    // В прогрессии они всё равно не участвуют — та смотрит только на kind='working'.
    feedback: kind !== 'warmup' && feedbackRaw ? (feedbackRaw as never) : null,
    painZone,
    prescribedWeightKg: prescribed ? Number(prescribed) : null,
    prescriptionSource: source ? (source as never) : null,
  })

  if (item.status === 'pending') {
    await db.update(sessionItems).set({ status: 'active' }).where(eq(sessionItems.id, item.id))
  }

  revalidatePath(`/session/${item.sessionId}`)
}

export async function deleteSet(formData: FormData) {
  const userId = await requireUser()
  const setId = String(formData.get('setId') ?? '')

  const [row] = await db
    .select({ set: setLogs, item: sessionItems })
    .from(setLogs)
    .innerJoin(sessionItems, eq(sessionItems.id, setLogs.sessionItemId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionItems.sessionId))
    .where(and(eq(setLogs.id, setId), eq(workoutSessions.userId, userId)))
  if (!row) throw new Error('Подход не найден')

  await db.delete(setLogs).where(eq(setLogs.id, setId))
  revalidatePath(`/session/${row.item.sessionId}`)
}

const DEFAULT_SETS = 3
const DEFAULT_TARGET_REPS = 12

/** Добавляет упражнение в идущую тренировку, не трогая шаблон. */
export async function addSessionItem(formData: FormData) {
  const userId = await requireUser()
  const sessionId = String(formData.get('sessionId') ?? '')
  const exerciseId = String(formData.get('exerciseId') ?? '')
  if (!exerciseId) throw new Error('Не выбрано упражнение')

  const [session] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
  if (!session) throw new Error('Тренировка не найдена')

  const [exercise] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.id, exerciseId), eq(exercises.userId, userId)))
  if (!exercise) throw new Error('Упражнение не найдено')

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${sessionItems.position}), -1)` })
    .from(sessionItems)
    .where(eq(sessionItems.sessionId, sessionId))

  await db.insert(sessionItems).values({
    sessionId,
    position: max + 1,
    exerciseId: exercise.id,
    equipmentModelId: await soleModelInGym(exercise.id, session.gymId),
    targetSets: DEFAULT_SETS,
    ...rangeFromTarget(exercise.targetReps ?? DEFAULT_TARGET_REPS),
  })

  revalidatePath(`/session/${sessionId}`)
}

/**
 * Заводит упражнение и сразу ставит его в тренировку.
 *
 * Железка выбирается из того, что в этом зале уже известно: у нового
 * оборудования нужны сетка весов, шаг и фото, а это отдельный экран.
 */
export async function createExerciseAndAdd(formData: FormData) {
  const userId = await requireUser()
  const sessionId = String(formData.get('sessionId') ?? '')
  const name = String(formData.get('name') ?? '').trim()
  const muscleGroup = String(formData.get('muscleGroup') ?? '') as MuscleCode
  const equipmentTypeId = String(formData.get('equipmentTypeId') ?? '')

  if (!name) throw new Error('Нужно название упражнения')
  if (!muscleGroup || !equipmentTypeId) {
    throw new Error('Не выбраны мышечная группа или тип тренажёра')
  }

  const lead = leadFrom(
    String(formData.get('lead') ?? ''),
    String(formData.get('leadMode') ?? ''),
  )
  if (lead.error) throw new Error(lead.error)

  const targetReps = Number(String(formData.get('targetReps') ?? '').trim())
  const [exercise] = await db
    .insert(exercises)
    .values({
      userId,
      name,
      muscleGroup,
      equipmentTypeId,
      targetReps: Number.isFinite(targetReps) && targetReps > 0 ? Math.round(targetReps) : 12,
      leadKg: lead.leadKg,
      leadPercents: lead.leadPercents,
    })
    .returning()

  const next = new FormData()
  next.set('sessionId', sessionId)
  next.set('exerciseId', exercise.id)
  await addSessionItem(next)
}

/**
 * Убирает пункт из тренировки насовсем.
 *
 * Это же и замена занятого тренажёра: убрать пункт, добавить другое упражнение.
 * Подставлять замену самому приложение не берётся — на одну мышечную группу
 * приходятся разные движения, и жим вместо сведения это не замена.
 *
 * Только пока по пункту ничего не записано: у начатого упражнения есть подходы,
 * и удаление молча стёрло бы их. Для такого случая есть «Пропустить» — оно
 * сохраняет факт, что упражнение планировалось и не было сделано.
 */
export async function removeSessionItem(formData: FormData) {
  const userId = await requireUser()
  const itemId = String(formData.get('itemId') ?? '')
  const { item } = await ownedItem(userId, itemId)

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(setLogs)
    .where(eq(setLogs.sessionItemId, item.id))
  if (n > 0) throw new Error('По упражнению есть подходы — используй «Пропустить»')

  await db.delete(sessionItems).where(eq(sessionItems.id, item.id))
  revalidatePath(`/session/${item.sessionId}`)
}

/** Ещё один подход сверх плана — план пункта растёт на единицу. */
export async function addSet(formData: FormData) {
  const userId = await requireUser()
  const itemId = String(formData.get('itemId') ?? '')
  const { item } = await ownedItem(userId, itemId)

  await db
    .update(sessionItems)
    .set({ extraSets: item.extraSets + 1, status: 'active' })
    .where(eq(sessionItems.id, item.id))

  revalidatePath(`/session/${item.sessionId}`)
}

/**
 * Переводит внимание на этот пункт.
 *
 * Заменяет и «вернуться к отложенному», и попытки переставлять упражнения
 * местами: к любому можно просто перейти тапом. Активным может быть только
 * один пункт, поэтому прежний возвращается в очередь.
 */
export async function focusItem(formData: FormData) {
  const userId = await requireUser()
  const itemId = String(formData.get('itemId') ?? '')
  const { item, session } = await ownedItem(userId, itemId)

  // Пункт мог остаться без тренажёра: его завели в зале уже после старта
  // тренировки. Если исполнение в зале одно — проставляем на месте, нечего
  // спрашивать о том, у чего один ответ.
  if (!item.equipmentModelId && item.exerciseId) {
    const sole = await soleModelInGym(item.exerciseId, session.gymId)
    if (sole) {
      await db
        .update(sessionItems)
        .set({ equipmentModelId: sole })
        .where(eq(sessionItems.id, item.id))
    }
  }

  // Прежний активный возвращается в очередь — но если в нём есть подходы,
  // он сделан, а не «ожидает»: иначе переход по списку стирал бы результат.
  await db
    .update(sessionItems)
    .set({
      status: sql`case when exists (
        select 1 from ${setLogs} where ${setLogs.sessionItemId} = ${sessionItems.id}
      ) then 'done'::session_item_status else 'pending'::session_item_status end`,
    })
    .where(and(eq(sessionItems.sessionId, item.sessionId), eq(sessionItems.status, 'active')))

  await db.update(sessionItems).set({ status: 'active' }).where(eq(sessionItems.id, item.id))
  revalidatePath(`/session/${item.sessionId}`)
}

/** Занято: пункт уезжает в конец, к нему предложим вернуться позже. */
export async function deferItem(formData: FormData) {
  const userId = await requireUser()
  const itemId = String(formData.get('itemId') ?? '')
  const { item } = await ownedItem(userId, itemId)

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${sessionItems.position}), 0)` })
    .from(sessionItems)
    .where(eq(sessionItems.sessionId, item.sessionId))

  await db
    .update(sessionItems)
    .set({ status: 'deferred', position: max + 1, deferredCount: item.deferredCount + 1 })
    .where(eq(sessionItems.id, item.id))

  revalidatePath(`/session/${item.sessionId}`)
}

export async function finishItem(formData: FormData) {
  const userId = await requireUser()
  const itemId = String(formData.get('itemId') ?? '')
  const { item } = await ownedItem(userId, itemId)
  await db.update(sessionItems).set({ status: 'done' }).where(eq(sessionItems.id, item.id))
  revalidatePath(`/session/${item.sessionId}`)
}

/**
 * Удаляет тренировку вместе с подходами — внешние ключи каскадные.
 *
 * Действие необратимое и меняет будущие подсказки: движок считает прогрессию
 * по записанным подходам, и удаление сессии убирает их из истории.
 */
export async function deleteSession(formData: FormData) {
  const userId = await requireUser()
  const sessionId = String(formData.get('sessionId') ?? '')

  const [found] = await db
    .select({ id: workoutSessions.id })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
  if (!found) throw new Error('Тренировка не найдена')

  await db.delete(workoutSessions).where(eq(workoutSessions.id, sessionId))
  redirect('/')
}

export async function finishSession(formData: FormData) {
  const userId = await requireUser()
  const sessionId = String(formData.get('sessionId') ?? '')

  // Что записано — сделано, что пусто — пропущено. Раньше незакрытые пункты
  // помечались пропущенными скопом, и упражнение с подходами теряло свой
  // статус только оттого, что по нему не нажали «Дальше».
  await db
    .update(sessionItems)
    .set({
      status: sql`case when exists (
        select 1 from ${setLogs} where ${setLogs.sessionItemId} = ${sessionItems.id}
      ) then 'done'::session_item_status else 'skipped'::session_item_status end`,
    })
    .where(
      and(
        eq(sessionItems.sessionId, sessionId),
        sql`${sessionItems.status} in ('pending','deferred','active')`,
      ),
    )

  await db
    .update(workoutSessions)
    .set({ endedAt: new Date() })
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))

  redirect('/')
}
