'use server'

import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db'
import { templateItems, templates } from '@/db/schema'
import { ownedExercise, ownedTemplate, ownedTemplateItem, requireUser } from '@/lib/access'
import { num, readForm, str, type FormResult } from '@/lib/form'

const DEFAULT_SETS = 3

/** План выбирают на главной, поэтому вместе со списком обновляется и она. */
function revalidateTemplates() {
  revalidatePath('/templates')
  revalidatePath('/')
}

export async function createTemplate(formData: FormData): Promise<FormResult> {
  const userId = await requireUser()
  const name = str(formData, 'name')
  if (!name) return { error: 'Нужно название плана' }

  const [tpl] = await db.insert(templates).values({ userId, name }).returning()
  revalidateTemplates()
  redirect(`/templates/${tpl.id}`)
}

export async function renameTemplate(formData: FormData): Promise<FormResult> {
  const userId = await requireUser()
  const id = str(formData, 'templateId')
  const name = str(formData, 'name')
  if (!name) return { error: 'Нужно название плана' }

  await ownedTemplate(userId, id)
  await db.update(templates).set({ name }).where(eq(templates.id, id))
  revalidateTemplates()
  revalidatePath(`/templates/${id}`)
}

export async function archiveTemplate(formData: FormData) {
  const userId = await requireUser()
  const id = str(formData, 'templateId')
  await ownedTemplate(userId, id)
  await db.update(templates).set({ isActive: false }).where(eq(templates.id, id))
  revalidateTemplates()
  redirect('/templates')
}

/** Подводки и цели повторов здесь нет: это свойства упражнения, а не плана. */
function itemFrom(formData: FormData) {
  const sets = Math.round(num(formData, 'sets', 'Рабочих подходов') ?? DEFAULT_SETS)
  return { sets: sets > 0 ? sets : DEFAULT_SETS, note: str(formData, 'note') || null }
}

export async function addTemplateItem(formData: FormData): Promise<FormResult> {
  const userId = await requireUser()
  const { value: fields, error } = readForm(formData, itemFrom)
  if (error !== undefined) return { error }
  const { id: templateId } = await ownedTemplate(userId, str(formData, 'templateId'))
  const exercise = await ownedExercise(userId, str(formData, 'exerciseId'))

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${templateItems.position}), -1)` })
    .from(templateItems)
    .where(eq(templateItems.templateId, templateId))

  await db.insert(templateItems).values({
    templateId,
    position: max + 1,
    exerciseId: exercise.id,
    ...fields,
  })
  revalidateTemplates()
  revalidatePath(`/templates/${templateId}`)
}

export async function updateTemplateItem(formData: FormData): Promise<FormResult> {
  const userId = await requireUser()
  const { value: fields, error } = readForm(formData, itemFrom)
  if (error !== undefined) return { error }
  const item = await ownedTemplateItem(userId, str(formData, 'itemId'))
  const exercise = await ownedExercise(userId, str(formData, 'exerciseId'))

  await db
    .update(templateItems)
    .set({ exerciseId: exercise.id, ...fields })
    .where(eq(templateItems.id, item.id))
  revalidatePath(`/templates/${item.templateId}`)
}

export async function removeTemplateItem(formData: FormData) {
  const userId = await requireUser()
  const item = await ownedTemplateItem(userId, str(formData, 'itemId'))

  await db.delete(templateItems).where(eq(templateItems.id, item.id))
  revalidateTemplates()
  revalidatePath(`/templates/${item.templateId}`)
}

/** Меняет пункт местами с соседом. Позиции внутри плана не обязаны быть плотными. */
export async function moveTemplateItem(formData: FormData) {
  const userId = await requireUser()
  const item = await ownedTemplateItem(userId, str(formData, 'itemId'))
  const direction = str(formData, 'direction') === 'up' ? -1 : 1

  const siblings = await db
    .select()
    .from(templateItems)
    .where(eq(templateItems.templateId, item.templateId))
    .orderBy(templateItems.position)

  const index = siblings.findIndex((s) => s.id === item.id)
  const neighbour = siblings[index + direction]
  if (!neighbour) return

  await db.batch([
    db
      .update(templateItems)
      .set({ position: neighbour.position })
      .where(eq(templateItems.id, item.id)),
    db
      .update(templateItems)
      .set({ position: item.position })
      .where(eq(templateItems.id, neighbour.id)),
  ])

  revalidatePath(`/templates/${item.templateId}`)
}
