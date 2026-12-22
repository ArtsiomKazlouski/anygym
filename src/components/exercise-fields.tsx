import { LeadInField } from '@/components/lead-in-field'
import { MuscleSelect } from '@/components/muscle-select'
import { Field, Input, Select } from '@/components/ui/field'
import { DEFAULT_TARGET_REPS } from '@/lib/exercises/target'

type Exercise = {
  name: string
  muscleGroup: string
  targetReps: number
  typeId: string
  leadKg: number[] | null
  leadPercents: number[] | null
}

/**
 * Поля упражнения — одни на все экраны, где его заводят или правят.
 *
 * Пара к `exerciseFrom`: что здесь спрашивают, то там и сохраняют.
 */
export function ExerciseFields({
  exercise,
  types,
  typeHint,
  counts,
  placeholder,
}: {
  /** Упражнение, которое правят. Нет — заводят новое. */
  exercise?: Exercise
  /** Из чего выбирать тип. Строка — тип уже известен, спрашивать не о чем. */
  types: { id: string; name: string; models?: number }[] | string
  typeHint?: string
  /** Сколько упражнений уже есть на каждую мышцу. */
  counts: Map<string, number>
  placeholder?: string
}) {
  return (
    <>
      <Field label="Название">
        <Input
          name="name"
          required
          placeholder={placeholder}
          defaultValue={exercise?.name ?? ''}
        />
      </Field>
      {typeof types === 'string' ? (
        <input type="hidden" name="equipmentTypeId" value={types} />
      ) : (
        <Field label="На чём делается" hint={typeHint}>
          <Select name="equipmentTypeId" required defaultValue={exercise?.typeId ?? ''}>
            {!exercise && (
              <option value="" disabled>
                Выбери тип тренажёра
              </option>
            )}
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.models && t.models > 1 ? ` · ${t.models} исполнения` : ''}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <MuscleSelect counts={counts} defaultValue={exercise?.muscleGroup} />
      <Field label="Целевые повторы">
        <Input
          name="targetReps"
          inputMode="numeric"
          required
          defaultValue={exercise?.targetReps ?? DEFAULT_TARGET_REPS}
        />
      </Field>
      <LeadInField item={exercise} />
    </>
  )
}
