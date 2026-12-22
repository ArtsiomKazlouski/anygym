import { and, countDistinct, eq, isNotNull, sql } from 'drizzle-orm'
import { db } from '@/db'
import { equipmentTypes, exercises, sessionItems, setLogs, workoutSessions } from '@/db/schema'

/** Весь каталог упражнений: цель повторов правится здесь. */
export async function allExercises(userId: string) {
  return db
    .select({
      id: exercises.id,
      name: exercises.name,
      muscleGroup: exercises.muscleGroup,
      targetReps: exercises.targetReps,
      leadKg: exercises.leadKg,
      leadPercents: exercises.leadPercents,
      typeId: equipmentTypes.id,
      typeName: equipmentTypes.name,
      typeKind: equipmentTypes.kind,
    })
    .from(exercises)
    .innerJoin(equipmentTypes, eq(equipmentTypes.id, exercises.equipmentTypeId))
    .where(and(eq(exercises.userId, userId), eq(exercises.isActive, true)))
    .orderBy(exercises.name)
}

/**
 * Сколько упражнений заведено на каждую мышечную группу.
 *
 * Показывается прямо в выборе: так видно перекос каталога — четыре упражнения
 * на бицепс и ни одного на спину — в тот момент, когда его можно исправить.
 */
export async function exercisesPerMuscle(userId: string) {
  const rows = await db
    .select({ muscleGroup: exercises.muscleGroup, n: sql<number>`count(*)::int` })
    .from(exercises)
    .where(and(eq(exercises.userId, userId), eq(exercises.isActive, true)))
    .groupBy(exercises.muscleGroup)
  return new Map(rows.map((r) => [r.muscleGroup as string, r.n]))
}

/**
 * В скольких тренировках делали каждое упражнение — по всем залам, за всё время.
 *
 * Сделано — значит, записан хоть один рабочий подход. Считаются тренировки,
 * а не подходы: иначе упражнение на четыре подхода обогнало бы то, что делают
 * чаще, но по два. Чего не делали ни разу, в ответе нет.
 */
export async function exerciseUsage(userId: string) {
  const rows = await db
    .select({ id: sessionItems.exerciseId, n: countDistinct(sessionItems.sessionId) })
    .from(sessionItems)
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionItems.sessionId))
    .innerJoin(setLogs, eq(setLogs.sessionItemId, sessionItems.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        eq(setLogs.kind, 'working'),
        isNotNull(sessionItems.exerciseId),
      ),
    )
    .groupBy(sessionItems.exerciseId)
  return new Map(rows.map((r) => [r.id as string, r.n]))
}

/**
 * Последний рабочий подход по каждому упражнению.
 *
 * Это и есть текущий вес: отдельно он нигде не хранится, движок считает
 * по записям.
 *
 * DISTINCT ON — расширение Postgres: одна строка на упражнение, самая свежая.
 * Через построитель запросов он не выражается, отсюда сырой SQL.
 */
export async function lastWorkingSets(userId: string) {
  const result = await db.execute(sql`
    select distinct on (si.exercise_id)
      si.exercise_id as exercise_id,
      sl.weight      as weight,
      sl.units       as units,
      sl.logged_at   as logged_at
    from ${setLogs} sl
    join ${sessionItems} si on si.id = sl.session_item_id
    join ${workoutSessions} ws on ws.id = si.session_id
    where ws.user_id = ${userId}
      and sl.kind = 'working'
      and si.exercise_id is not null
    order by si.exercise_id, sl.logged_at desc
  `)

  const rows = (Array.isArray(result) ? result : (result.rows ?? [])) as {
    exercise_id: string
    weight: string
    units: 'kg' | 'lb'
    logged_at: string
  }[]

  return new Map(
    rows.map((r) => [
      r.exercise_id,
      { weight: Number(r.weight), units: r.units, at: new Date(r.logged_at) },
    ]),
  )
}

export async function exerciseById(userId: string, exerciseId: string) {
  const [row] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.id, exerciseId), eq(exercises.userId, userId)))
  return row ?? null
}
