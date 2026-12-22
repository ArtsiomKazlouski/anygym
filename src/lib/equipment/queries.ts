import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/db'
import {
  equipmentModels,
  equipmentSetups,
  equipmentTypes,
  exercises,
  gymEquipment,
  gyms,
} from '@/db/schema'
import { MODEL_COLUMNS } from './columns'

/**
 * Счёт оборудования делается соединением, а не коррелированным подзапросом.
 *
 * В запросе по одной таблице Drizzle рендерит колонки без имени таблицы,
 * и внутри подзапроса «id» разрешался в gym_equipment.id вместо gym.id —
 * условие всегда ложно, счёт всегда ноль. Соединение от такой эвристики
 * не зависит.
 */
export async function gymsWithCounts(userId: string) {
  return db
    .select({
      id: gyms.id,
      name: gyms.name,
      note: gyms.note,
      equipment: sql<number>`count(${gymEquipment.id})::int`,
    })
    .from(gyms)
    .leftJoin(
      gymEquipment,
      and(eq(gymEquipment.gymId, gyms.id), eq(gymEquipment.isActive, true)),
    )
    .where(and(eq(gyms.userId, userId), eq(gyms.isActive, true)))
    .groupBy(gyms.id)
    .orderBy(gyms.name)
}

/** Типы тренажёров — то, на чём делается упражнение. Один список на все залы. */
export async function allTypes(userId: string) {
  return db
    .select({
      id: equipmentTypes.id,
      name: equipmentTypes.name,
      kind: equipmentTypes.kind,
      models: sql<number>`count(${equipmentModels.id})::int`,
    })
    .from(equipmentTypes)
    .leftJoin(equipmentModels, eq(equipmentModels.typeId, equipmentTypes.id))
    .where(eq(equipmentTypes.userId, userId))
    .groupBy(equipmentTypes.id)
    .orderBy(equipmentTypes.name)
}

export async function gymWithEquipment(userId: string, gymId: string) {
  const [gym] = await db
    .select()
    .from(gyms)
    .where(and(eq(gyms.id, gymId), eq(gyms.userId, userId)))
  if (!gym) return null

  const equipment = await db
    .select({
      link: gymEquipment,
      model: MODEL_COLUMNS,
      typeName: equipmentTypes.name,
      kind: equipmentTypes.kind,
      exercises: sql<number>`(
        select count(*)::int from ${exercises}
        where ${exercises.equipmentTypeId} = ${equipmentTypes.id} and ${exercises.isActive}
      )`,
    })
    .from(gymEquipment)
    .innerJoin(equipmentModels, eq(equipmentModels.id, gymEquipment.equipmentModelId))
    .innerJoin(equipmentTypes, eq(equipmentTypes.id, equipmentModels.typeId))
    .where(and(eq(gymEquipment.gymId, gymId), eq(gymEquipment.isActive, true)))
    .orderBy(equipmentTypes.name, equipmentModels.name)

  const linkedIds = new Set(equipment.map((e) => e.model.id))
  const others = (
    await db
      .select({
        id: equipmentModels.id,
        name: equipmentModels.name,
        kind: equipmentTypes.kind,
        typeName: equipmentTypes.name,
        notes: equipmentModels.notes,
        updatedAt: equipmentModels.updatedAt,
        hasPhoto: sql<boolean>`${equipmentModels.photo} is not null`,
      })
      .from(equipmentModels)
      .innerJoin(equipmentTypes, eq(equipmentTypes.id, equipmentModels.typeId))
      .where(eq(equipmentModels.userId, userId))
      .orderBy(equipmentTypes.name, equipmentModels.name)
  ).filter((m) => !linkedIds.has(m.id))

  return { gym, equipment, others }
}

export async function equipmentCard(userId: string, modelId: string) {
  const [row] = await db
    .select({ model: MODEL_COLUMNS, type: equipmentTypes })
    .from(equipmentModels)
    .innerJoin(equipmentTypes, eq(equipmentTypes.id, equipmentModels.typeId))
    .where(and(eq(equipmentModels.id, modelId), eq(equipmentModels.userId, userId)))
  if (!row) return null
  const { model, type } = row

  const [inGyms, onIt, setups] = await Promise.all([
    db
      .select({ id: gyms.id, name: gyms.name, linkId: gymEquipment.id })
      .from(gymEquipment)
      .innerJoin(gyms, eq(gyms.id, gymEquipment.gymId))
      .where(and(eq(gymEquipment.equipmentModelId, modelId), eq(gymEquipment.isActive, true)))
      .orderBy(gyms.name),
    // Упражнения привязаны к типу, а не к этой железке: на карточке показываем
    // всё, что на таком типе делается, — на ней это и будет делаться.
    db
      .select({
        id: exercises.id,
        name: exercises.name,
        muscleGroup: exercises.muscleGroup,
        targetReps: exercises.targetReps,
        typeId: exercises.equipmentTypeId,
        leadKg: exercises.leadKg,
        leadPercents: exercises.leadPercents,
      })
      .from(exercises)
      .where(and(eq(exercises.equipmentTypeId, type.id), eq(exercises.isActive, true)))
      .orderBy(exercises.name),
    db
      .select()
      .from(equipmentSetups)
      .where(
        and(eq(equipmentSetups.userId, userId), eq(equipmentSetups.equipmentModelId, modelId)),
      ),
  ])

  // Настройка на модель вообще; переопределения на конкретный зал — отдельно.
  const setup = setups.find((s) => s.gymEquipmentId == null) ?? null
  return { model, type, inGyms, exercises: onIt, setup }
}

/** Байты фото. Отдельно от остальных колонок: см. MODEL_COLUMNS. */
export async function modelPhoto(userId: string, modelId: string) {
  const [row] = await db
    .select({ photo: equipmentModels.photo, mime: equipmentModels.photoMime })
    .from(equipmentModels)
    .where(and(eq(equipmentModels.id, modelId), eq(equipmentModels.userId, userId)))
  return row ?? null
}
