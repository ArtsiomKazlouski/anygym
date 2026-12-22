import { ExerciseFields } from '@/components/exercise-fields'
import { ExerciseAdder, type PickableExercise } from '@/components/exercise-picker'
import { SubmitButton } from '@/components/submit-button'
import { AddDisclosure } from '@/components/ui/disclosure'
import { formStyles } from '@/components/ui/field'
import { addSessionItem, createExerciseAndAdd } from '@/lib/session/actions'

type EquipmentType = { id: string; name: string }

/**
 * Добавление упражнения в идущую тренировку.
 *
 * Шаблон — это пресет, а не обязательство: разгибания по одной ноге после
 * травмы делаются не всегда, заводить их в план на постоянной основе незачем,
 * но записывать нужно. Отсюда же и замена занятого тренажёра: пункт убирается,
 * на его место добавляется другое упражнение.
 *
 * Выбор из готовых и заведение нового — две отдельные строки: первое бывает
 * часто и делается в одно касание, второе — раз в месяц и это целая форма.
 */
export function AddExercise({
  sessionId,
  exercises,
  types,
  muscleCounts,
}: {
  sessionId: string
  exercises: PickableExercise[]
  types: EquipmentType[]
  muscleCounts: Map<string, number>
}) {
  return (
    <>
      {exercises.length > 0 && (
        <ExerciseAdder action={addSessionItem} sessionId={sessionId} exercises={exercises} />
      )}

      <AddDisclosure label="Завести новое упражнение">
        <form action={createExerciseAndAdd} className={formStyles}>
          <input type="hidden" name="sessionId" value={sessionId} />
          <ExerciseFields
            types={types}
            typeHint="Тренажёры этого зала. Новый заводится в разделе «Залы»: ему нужны сетка весов и шаг."
            counts={muscleCounts}
            placeholder="Разгибание ног по одной"
          />
          <SubmitButton>Завести и добавить</SubmitButton>
        </form>
      </AddDisclosure>
    </>
  )
}
