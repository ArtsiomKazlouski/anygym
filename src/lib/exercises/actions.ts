'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { exercises } from '@/db/schema'
import { ownedExercise, ownedType, requireUser } from '@/lib/access'
import { str } from '@/lib/form'
import { exerciseFrom } from './fields'

/** Упражнение видно на трёх экранах; карточка тренажёра — ещё один, если пришли с неё. */
function revalidateExercises(modelId: string) {
  revalidatePath('/exercises')
  revalidatePath('/templates')
  if (modelId) revalidatePath(`/equipment/${modelId}`)
}

export async function createExercise(formData: FormData) {
  const userId = await requireUser()
  const fields = exerciseFrom(formData)
  await ownedType(userId, fields.equipmentTypeId)

  await db.insert(exercises).values({ userId, ...fields })
  revalidateExercises(str(formData, 'modelId'))
}

export async function updateExercise(formData: FormData) {
  const userId = await requireUser()
  const exercise = await ownedExercise(userId, str(formData, 'exerciseId'))
  const fields = exerciseFrom(formData)
  await ownedType(userId, fields.equipmentTypeId)

  await db.update(exercises).set(fields).where(eq(exercises.id, exercise.id))
  revalidateExercises(str(formData, 'modelId'))
}

/** Убирает из каталога. Записанные подходы и планы, где упражнение есть, остаются. */
export async function archiveExercise(formData: FormData) {
  const userId = await requireUser()
  const exercise = await ownedExercise(userId, str(formData, 'exerciseId'))

  await db.update(exercises).set({ isActive: false }).where(eq(exercises.id, exercise.id))
  revalidateExercises(str(formData, 'modelId'))
}
