import { SubmitButton } from '@/components/submit-button'
import { MuscleSelect } from '@/components/muscle-select'
import { LeadInField } from '@/components/lead-in-field'
import { AddDisclosure, MinorDisclosure } from '@/components/ui/disclosure'
import { Field, Input, Select, formStyles } from '@/components/ui/field'
import { addSessionItem, createExerciseAndAdd } from '@/lib/session/actions'

type Exercise = { id: string; name: string; modelName: string }
type EquipmentType = { id: string; name: string }

/**
 * Добавление упражнения в идущую тренировку.
 *
 * Шаблон — это пресет, а не обязательство: разгибания по одной ноге после
 * травмы делаются не всегда, заводить их в план на постоянной основе незачем,
 * но записывать нужно. Отсюда же и замена занятого тренажёра: пункт убирается,
 * на его место добавляется другое упражнение.
 *
 * Свёрнуто по умолчанию: во время тренировки нужно редко, а место занимает.
 */
export function AddExercise({
  sessionId,
  exercises,
  types,
  muscleCounts,
}: {
  sessionId: string
  exercises: Exercise[]
  types: EquipmentType[]
  muscleCounts: Map<string, number>
}) {
  return (
    <AddDisclosure label="Добавить упражнение">
      {exercises.length > 0 && (
        <form action={addSessionItem} className={formStyles}>
          <input type="hidden" name="sessionId" value={sessionId} />
          <Field label="Из тех, что уже есть">
            <Select name="exerciseId" required defaultValue="">
              <option value="" disabled>
                Выбери упражнение
              </option>
              {exercises.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.modelName}
                </option>
              ))}
            </Select>
          </Field>
          <SubmitButton>Добавить</SubmitButton>
        </form>
      )}

      <div className="mt-2">
        <MinorDisclosure label="Завести новое упражнение">
          <form action={createExerciseAndAdd} className={formStyles}>
            <input type="hidden" name="sessionId" value={sessionId} />
            <Field label="Название">
              <Input name="name" required placeholder="Разгибание ног по одной" />
            </Field>
            <Field
              label="На чём делается"
              hint="Тренажёры этого зала. Новый заводится в разделе «Залы»: ему нужны сетка весов и шаг."
            >
              <Select name="equipmentTypeId" required defaultValue="">
                <option value="" disabled>
                  Выбери тип тренажёра
                </option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <MuscleSelect counts={muscleCounts} />
            <Field label="Целевые повторы">
              <Input name="targetReps" inputMode="numeric" placeholder="Обычно 12" />
            </Field>
            <LeadInField />
            <SubmitButton>Завести и добавить</SubmitButton>
          </form>
        </MinorDisclosure>
      </div>
    </AddDisclosure>
  )
}
