'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ExerciseField, type PickableExercise } from '@/components/exercise-picker'
import { SubmitButton } from '@/components/submit-button'
import { ActionForm } from '@/components/action-form'
import { Field, Input } from '@/components/ui/field'
import type { FormResult } from '@/lib/form'

/**
 * Пункт плана: упражнение и сколько его делать сегодня.
 *
 * Подводка и цель повторов сюда не входят — это свойства упражнения,
 * одинаковые в любом плане. Здесь только то, что зависит от дня.
 *
 * Выбранное упражнение помнит сама форма, поэтому после отправки она
 * не очищается: чтобы начать новый пункт с пустого поля, ей меняют key.
 */
export function TemplateItemForm({
  action,
  templateId,
  item,
  exercise = null,
  catalog,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<FormResult>
  templateId: string
  item?: { id: string; sets: number; note: string | null }
  /** Упражнение пункта, который правят. */
  exercise?: PickableExercise | null
  catalog: PickableExercise[]
  submitLabel: string
}) {
  const [selected, setSelected] = useState(exercise)

  return (
    <ActionForm action={action}>
      <input type="hidden" name="templateId" value={templateId} />
      {item && <input type="hidden" name="itemId" value={item.id} />}

      <ExerciseField
        exercises={catalog}
        selected={selected}
        onSelect={setSelected}
        notFound={
          <>
            Новое заводится в{' '}
            <Link href="/exercises" className="font-medium text-accent">
              «Упражнениях»
            </Link>
            .
          </>
        }
      />

      <Field label="Рабочих подходов">
        <Input name="sets" inputMode="numeric" defaultValue={item?.sets ?? 3} />
      </Field>

      <Field label="Заметка">
        <Input name="note" defaultValue={item?.note ?? ''} />
      </Field>

      <SubmitButton disabled={!selected}>{submitLabel}</SubmitButton>
    </ActionForm>
  )
}
