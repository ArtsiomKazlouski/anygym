import { InputError, num, oneOf, str } from '../form.ts'
import { MUSCLE_CODES } from '../muscles.ts'
import { leadFrom } from './lead.ts'
import { DEFAULT_TARGET_REPS } from './target.ts'

/**
 * Упражнение из формы — пара к `ExerciseFields`.
 *
 * Упражнение заводят и правят на трёх экранах, и раньше у каждого были свои
 * поля и свой разбор. Они разошлись: на одном экране тип тренажёра показывался,
 * но не сохранялся, на другом его не было, а действие его требовало. Теперь
 * форма одна и разбор один — новое поле добавляется в эти два места.
 */
export function exerciseFrom(form: FormData) {
  const name = str(form, 'name')
  const muscleGroup = oneOf(form, 'muscleGroup', MUSCLE_CODES)
  const equipmentTypeId = str(form, 'equipmentTypeId')
  if (!name) throw new InputError('Нужно название упражнения')
  if (!equipmentTypeId) throw new InputError('Выбери, на чём делается')
  if (!muscleGroup) throw new InputError('Выбери главную мышцу')

  const targetReps = Math.round(
    num(form, 'targetReps', 'Целевые повторы') ?? DEFAULT_TARGET_REPS,
  )
  if (targetReps < 1) throw new InputError('Целевых повторов — не меньше одного')

  const { error, ...lead } = leadFrom(str(form, 'lead'), str(form, 'leadMode'))
  if (error) throw new InputError(`Подводка. ${error}`)

  return { name, muscleGroup, equipmentTypeId, targetReps, ...lead }
}
