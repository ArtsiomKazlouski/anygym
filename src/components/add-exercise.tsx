import { ExerciseFields } from '@/components/exercise-fields'
import { ExerciseAdder, type PickableExercise } from '@/components/exercise-picker'
import { SubmitButton } from '@/components/submit-button'
import { ActionForm } from '@/components/action-form'
import { AddDisclosure } from '@/components/ui/disclosure'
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
  added,
  types,
  muscleCounts,
}: {
  sessionId: string
  /** Что можно добавить: упражнения этого зала, которых в тренировке ещё нет. */
  exercises: PickableExercise[]
  added: PickableExercise[]
  types: EquipmentType[]
  muscleCounts: Map<string, number>
}) {
  return (
    <>
      {exercises.length > 0 && (
        <ExerciseAdder
          action={addSessionItem}
          sessionId={sessionId}
          exercises={exercises}
          added={added}
        />
      )}

      <AddDisclosure label="Завести новое упражнение">
        <ActionForm action={createExerciseAndAdd}>
          <input type="hidden" name="sessionId" value={sessionId} />
          <ExerciseFields
            types={types}
            typeHint="Тренажёры этого зала. Новый заводится в разделе «Залы»: ему нужны сетка весов и шаг."
            counts={muscleCounts}
            placeholder="Разгибание ног по одной"
          />
          <SubmitButton>Завести и добавить</SubmitButton>
        </ActionForm>
      </AddDisclosure>
    </>
  )
}
