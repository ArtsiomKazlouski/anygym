'use server'

import { and, eq, isNull } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db'
import { equipmentModels, equipmentSetups, gymEquipment, gyms, weightUnits } from '@/db/schema'
import { ownedGym, ownedGymEquipment, ownedModel, ownedType, requireUser } from '@/lib/access'
import { num, oneOf, str } from '@/lib/form'
import { parseLadder } from './ladder'
import { SETUP_FIELDS } from './setup'

/** Залы выбирают на главной, поэтому вместе со списком обновляется и она. */
function revalidateGyms() {
  revalidatePath('/gyms')
  revalidatePath('/')
}

export async function createGym(formData: FormData) {
  const userId = await requireUser()
  const name = str(formData, 'name')
  if (!name) throw new Error('Нужно название зала')

  const [gym] = await db
    .insert(gyms)
    .values({ userId, name, note: str(formData, 'note') || null })
    .returning()
  revalidateGyms()
  redirect(`/gyms/${gym.id}`)
}

export async function renameGym(formData: FormData) {
  const userId = await requireUser()
  const name = str(formData, 'name')
  if (!name) throw new Error('Нужно название зала')
  const gym = await ownedGym(userId, str(formData, 'gymId'))

  await db
    .update(gyms)
    .set({ name, note: str(formData, 'note') || null })
    .where(eq(gyms.id, gym.id))
  revalidateGyms()
  revalidatePath(`/gyms/${gym.id}`)
}

/**
 * Убирает зал из списка, не удаляя его.
 *
 * На зал ссылаются проведённые тренировки, и удалять его значило бы либо
 * терять историю, либо ломать ссылки. Зал просто перестаёт предлагаться
 * при старте тренировки и в каталоге; прошлые тренировки остаются целыми.
 */
export async function archiveGym(formData: FormData) {
  const userId = await requireUser()
  const gym = await ownedGym(userId, str(formData, 'gymId'))

  await db.update(gyms).set({ isActive: false }).where(eq(gyms.id, gym.id))
  revalidateGyms()
  redirect('/gyms')
}

/** Поля карточки тренажёра, кроме типа. Ряд весов — короткой записью: «1-10, 12-40 через 2». */
function modelFrom(formData: FormData) {
  const name = str(formData, 'name')
  if (!name) throw new Error('Нужно название тренажёра')

  const { values, error } = parseLadder(str(formData, 'ladder'))
  if (error) throw new Error(error)

  return {
    name,
    units: oneOf(formData, 'units', weightUnits.enumValues) ?? 'kg',
    step: num(formData, 'step'),
    rampStep: num(formData, 'rampStep'),
    minWeight: num(formData, 'minWeight'),
    maxWeight: num(formData, 'maxWeight'),
    barWeight: num(formData, 'barWeight'),
    ladder: values.length > 0 ? values : null,
    notes: str(formData, 'notes') || null,
  }
}

export async function createEquipment(formData: FormData) {
  const userId = await requireUser()
  const fields = modelFrom(formData)
  const gym = await ownedGym(userId, str(formData, 'gymId'))
  const type = await ownedType(userId, str(formData, 'typeId'))

  // Одной транзакцией: железка без зала не видна ни на одном экране.
  const id = crypto.randomUUID()
  await db.batch([
    db.insert(equipmentModels).values({ id, userId, typeId: type.id, ...fields }),
    db.insert(gymEquipment).values({ gymId: gym.id, equipmentModelId: id }),
  ])
  revalidateGyms()
  revalidatePath(`/gyms/${gym.id}`)
  redirect(`/equipment/${id}`)
}

export async function updateEquipment(formData: FormData) {
  const userId = await requireUser()
  const fields = modelFrom(formData)
  const model = await ownedModel(userId, str(formData, 'modelId'))
  const type = await ownedType(userId, str(formData, 'typeId'))

  await db
    .update(equipmentModels)
    .set({ typeId: type.id, ...fields, updatedAt: new Date() })
    .where(eq(equipmentModels.id, model.id))
  revalidatePath(`/equipment/${model.id}`)
}

export async function linkEquipment(formData: FormData) {
  const userId = await requireUser()
  const gym = await ownedGym(userId, str(formData, 'gymId'))
  const model = await ownedModel(userId, str(formData, 'equipmentModelId'))

  // Связка могла остаться с прошлого раза: железку убирали из зала, не удаляя.
  await db
    .insert(gymEquipment)
    .values({ gymId: gym.id, equipmentModelId: model.id })
    .onConflictDoUpdate({
      target: [gymEquipment.gymId, gymEquipment.equipmentModelId],
      set: { isActive: true },
    })
  revalidateGyms()
  revalidatePath(`/gyms/${gym.id}`)
}

/**
 * Переопределения сетки для этого зала.
 *
 * Одна модель стоит в разных залах, и сетка у неё может отличаться: тот же
 * модельный ряд бывает со стеком в фунтах, у гантельного ряда другой верх.
 * Пустое поле означает «как у модели», а не ноль.
 */
export async function updateGymEquipment(formData: FormData) {
  const userId = await requireUser()
  const { link, modelUnits } = await ownedGymEquipment(userId, str(formData, 'linkId'))

  const { values, error } = parseLadder(str(formData, 'ladderOverride'))
  if (error) throw new Error(error)

  const units = oneOf(formData, 'unitsOverride', weightUnits.enumValues)
  const step = num(formData, 'stepOverride')
  const min = num(formData, 'minOverride')
  const max = num(formData, 'maxOverride')

  // Смена единиц без остальных полей — молчаливая путаница: минимум
  // и максимум модели заданы в её единицах и были бы прочитаны как чужие.
  // Ряд весов задаёт сетку целиком, поэтому с ним границы не нужны.
  if (units && units !== modelUnits && values.length === 0) {
    if (step == null || min == null || max == null) {
      throw new Error(
        'Сменил единицы — задай шаг, минимум и максимум в них же, иначе числа модели будут прочитаны как чужие',
      )
    }
  }

  await db
    .update(gymEquipment)
    .set({
      locationNote: str(formData, 'locationNote') || null,
      unitsOverride: units,
      stepOverride: step,
      rampStepOverride: num(formData, 'rampStepOverride'),
      minOverride: min,
      maxOverride: max,
      ladderOverride: values.length > 0 ? values : null,
    })
    .where(eq(gymEquipment.id, link.id))

  revalidatePath(`/gyms/${link.gymId}`)
}

/**
 * Убирает железку из зала, не удаляя модель: история подходов висит на
 * упражнении и модели, и терять её из-за того, что тренажёр вынесли,
 * нельзя — в другом зале такой же может стоять.
 */
export async function unlinkEquipment(formData: FormData) {
  const userId = await requireUser()
  const { link } = await ownedGymEquipment(userId, str(formData, 'linkId'))

  await db.update(gymEquipment).set({ isActive: false }).where(eq(gymEquipment.id, link.id))
  revalidateGyms()
  revalidatePath(`/gyms/${link.gymId}`)
}

/** Запомненные настройки: сиденье, спинка, хват. Пустые поля не сохраняются. */
export async function saveSetup(formData: FormData) {
  const userId = await requireUser()
  const { id: equipmentModelId } = await ownedModel(userId, str(formData, 'modelId'))

  const settings: Record<string, string> = {}
  for (const key of SETUP_FIELDS) {
    const value = str(formData, key)
    if (value) settings[key] = value
  }
  const note = str(formData, 'note') || null

  const [existing] = await db
    .select()
    .from(equipmentSetups)
    .where(
      and(
        eq(equipmentSetups.userId, userId),
        eq(equipmentSetups.equipmentModelId, equipmentModelId),
        isNull(equipmentSetups.gymEquipmentId),
      ),
    )

  if (existing) {
    await db
      .update(equipmentSetups)
      .set({ settings, note, updatedAt: new Date() })
      .where(eq(equipmentSetups.id, existing.id))
  } else {
    await db.insert(equipmentSetups).values({ userId, equipmentModelId, settings, note })
  }
  revalidatePath(`/equipment/${equipmentModelId}`)
}

/** Наибольший размер картинки после сжатия. Браузер должен уложиться сам. */
const PHOTO_LIMIT_BYTES = 400_000

/**
 * Фото железки.
 *
 * Приходит уже сжатым: браузер уменьшает снимок до 400px по длинной стороне
 * и переводит в WebP. Снимок с телефона — это 3-5 МБ, и гнать их на сервер,
 * чтобы сжать там, значит платить трафиком в зале, где связь и так так себе.
 *
 * Фото нужно не для красоты: это способ узнать в новом зале, что тренажёр
 * тот же самый, а без узнавания не работает перенос истории между залами.
 */
export async function savePhoto(formData: FormData) {
  const userId = await requireUser()
  const modelId = str(formData, 'modelId')
  const dataUrl = String(formData.get('photo') ?? '')

  if (!dataUrl) throw new Error('Фото не выбрано')

  const parsed = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!parsed) throw new Error('Неожиданный формат фото')

  const bytes = Buffer.from(parsed[2], 'base64')
  if (bytes.length === 0) throw new Error('Пустое фото')
  if (bytes.length > PHOTO_LIMIT_BYTES) {
    throw new Error('Фото не сжалось — попробуй снять ещё раз')
  }

  await db
    .update(equipmentModels)
    .set({ photo: bytes, photoMime: parsed[1], updatedAt: new Date() })
    .where(and(eq(equipmentModels.id, modelId), eq(equipmentModels.userId, userId)))

  revalidatePath(`/equipment/${modelId}`)
}

export async function deletePhoto(formData: FormData) {
  const userId = await requireUser()
  const modelId = str(formData, 'modelId')

  await db
    .update(equipmentModels)
    .set({ photo: null, photoMime: null, updatedAt: new Date() })
    .where(and(eq(equipmentModels.id, modelId), eq(equipmentModels.userId, userId)))

  revalidatePath(`/equipment/${modelId}`)
}
