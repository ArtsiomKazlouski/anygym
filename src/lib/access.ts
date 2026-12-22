import { and, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/db'
import {
  equipmentModels,
  equipmentTypes,
  exercises,
  gymEquipment,
  gyms,
  sessionItems,
  templateItems,
  templates,
  workoutSessions,
} from '@/db/schema'

/**
 * Кто спрашивает и его ли это.
 *
 * Серверное действие — открытый адрес: id в форме можно подменить, поэтому
 * каждый проверяется до записи. Проверки собраны здесь, чтобы не писать их
 * в каждом действии заново: в половине мест её просто забывали.
 */
export async function currentUser() {
  const session = await auth()
  const id = session?.user?.id
  if (!id) redirect('/signin')
  return { id, email: session?.user?.email ?? null }
}

export async function requireUser(): Promise<string> {
  return (await currentUser()).id
}

export async function ownedGym(userId: string, gymId: string) {
  const [row] = await db
    .select()
    .from(gyms)
    .where(and(eq(gyms.id, gymId), eq(gyms.userId, userId)))
  if (!row) throw new Error('Зал не найден')
  return row
}

export async function ownedType(userId: string, typeId: string) {
  const [row] = await db
    .select()
    .from(equipmentTypes)
    .where(and(eq(equipmentTypes.id, typeId), eq(equipmentTypes.userId, userId)))
  if (!row) throw new Error('Тип тренажёра не найден')
  return row
}

export async function ownedModel(userId: string, modelId: string) {
  const [row] = await db
    .select({ id: equipmentModels.id, typeId: equipmentModels.typeId })
    .from(equipmentModels)
    .where(and(eq(equipmentModels.id, modelId), eq(equipmentModels.userId, userId)))
  if (!row) throw new Error('Тренажёр не найден')
  return row
}

/** Железка в зале. Чья она, решает зал: у самой связки владельца нет. */
export async function ownedGymEquipment(userId: string, linkId: string) {
  const [row] = await db
    .select({ link: gymEquipment, modelUnits: equipmentModels.units })
    .from(gymEquipment)
    .innerJoin(gyms, eq(gyms.id, gymEquipment.gymId))
    .innerJoin(equipmentModels, eq(equipmentModels.id, gymEquipment.equipmentModelId))
    .where(and(eq(gymEquipment.id, linkId), eq(gyms.userId, userId)))
  if (!row) throw new Error('Тренажёр в зале не найден')
  return row
}

export async function ownedExercise(userId: string, exerciseId: string) {
  const [row] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.id, exerciseId), eq(exercises.userId, userId)))
  if (!row) throw new Error('Упражнение не найдено')
  return row
}

export async function ownedTemplate(userId: string, templateId: string) {
  const [row] = await db
    .select()
    .from(templates)
    .where(and(eq(templates.id, templateId), eq(templates.userId, userId)))
  if (!row) throw new Error('План не найден')
  return row
}

export async function ownedTemplateItem(userId: string, itemId: string) {
  const [row] = await db
    .select({ item: templateItems })
    .from(templateItems)
    .innerJoin(templates, eq(templates.id, templateItems.templateId))
    .where(and(eq(templateItems.id, itemId), eq(templates.userId, userId)))
  if (!row) throw new Error('Пункт не найден')
  return row.item
}

export async function ownedSession(userId: string, sessionId: string) {
  const [row] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
  if (!row) throw new Error('Тренировка не найдена')
  return row
}

/** Пункт тренировки вместе с самой тренировкой: зал нужен почти всегда. */
export async function ownedSessionItem(userId: string, itemId: string) {
  const [row] = await db
    .select({ item: sessionItems, session: workoutSessions })
    .from(sessionItems)
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionItems.sessionId))
    .where(and(eq(sessionItems.id, itemId), eq(workoutSessions.userId, userId)))
  if (!row) throw new Error('Пункт не найден')
  return row
}
