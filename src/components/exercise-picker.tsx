'use client'

import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { addRowStyles } from '@/components/ui/disclosure'
import { ChoiceButton } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'
import { SearchInput } from '@/components/ui/search-input'
import { Sheet } from '@/components/ui/sheet'
import { RowText, rowStyles } from '@/components/ui/surface'
import { muscleTitle } from '@/lib/muscles'
import { matchesQuery } from '@/lib/search'

export type PickableExercise = {
  id: string
  name: string
  muscleGroup: string
  modelName: string
}

/** Мышца первой: по ней выбирают, а тренажёр отличает похожие названия. */
const detailsOf = (e: PickableExercise) => `${muscleTitle(e.muscleGroup)} · ${e.modelName}`

/** Ищется всё, что видно в строке, и ничего сверх того. */
const matches = (e: PickableExercise, query: string) =>
  matchesQuery(`${e.name} ${detailsOf(e)}`, query)

const ROW = `w-full text-left ${rowStyles}`

/**
 * Выбор упражнения: лист с поиском и строками в две линии.
 *
 * Системный select рисует браузер: он узкий, в одну строку, и искать в нём
 * нечем. Каталог же растёт, и одно название без тренажёра ничего не говорит —
 * жим бывает на штанге, на гантелях и в машине.
 *
 * Порядок строк задаёт страница: частые наверху, см. byUsage.
 */
function ExerciseSheet({
  ref,
  title,
  exercises,
  added = [],
  notFound,
  onClose,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>
  title: string
  exercises: PickableExercise[]
  /**
   * Уже в тренировке: в списке их нет, но на поиск лист отвечает, где они.
   * Иначе «ничего не нашлось» подсказало бы завести такое же второй раз.
   */
  added?: PickableExercise[]
  /** Что делать, если нужного упражнения нет. */
  notFound: ReactNode
  onClose: () => void
  /** Строка: на тренировке она отправляет форму, в плане — подставляет выбор. */
  children: (exercise: PickableExercise, text: ReactNode) => ReactNode
}) {
  const [query, setQuery] = useState('')
  const found = exercises.filter((e) => matches(e, query))
  const foundAdded = query.trim() ? added.filter((e) => matches(e, query)) : []

  return (
    <Sheet
      ref={ref}
      title={title}
      onClose={onClose}
      header={
        <SearchInput
          aria-label="Поиск упражнения"
          placeholder="Название, мышца, тренажёр"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      }
    >
      {found.map((e) => children(e, <RowText full title={e.name} subtitle={detailsOf(e)} />))}
      {foundAdded.length > 0 && (
        <p className="p-4 text-body text-muted">
          Уже в тренировке: {foundAdded.map((e) => `«${e.name}»`).join(', ')}.
        </p>
      )}
      {found.length === 0 && foundAdded.length === 0 && (
        <p className="p-4 text-body text-muted">Ничего не нашлось. {notFound}</p>
      )}
    </Sheet>
  )
}

/**
 * «Добавить упражнение» на тренировке: нажал на строку — упражнение добавлено.
 *
 * Отдельного подтверждения нет: пока подходов нет, лишнее убирается из строки.
 */
export function ExerciseAdder({
  action,
  sessionId,
  exercises,
  added,
}: {
  action: (formData: FormData) => Promise<void>
  sessionId: string
  exercises: PickableExercise[]
  added: PickableExercise[]
}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  return (
    <form
      action={async (formData) => {
        await action(formData)
        sheet.current?.close()
      }}
      className="rounded-card bg-surface"
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`w-full ${addRowStyles}`}
      >
        <Icon name="plus" />
        Добавить упражнение
      </button>

      {open && (
        <ExerciseSheet
          ref={sheet}
          title="Добавить упражнение"
          exercises={exercises}
          added={added}
          notFound="Закрой список и нажми «Завести новое упражнение»."
          onClose={() => setOpen(false)}
        >
          {(e, text) => (
            <SubmitButton
              key={e.id}
              variant="bare"
              name="exerciseId"
              value={e.id}
              className={ROW}
            >
              {text}
            </SubmitButton>
          )}
        </ExerciseSheet>
      )}
    </form>
  )
}

/** Поле «Упражнение» в форме: нажатие подставляет выбор, сохраняет сама форма. */
export function ExerciseField({
  exercises,
  selected,
  onSelect,
  notFound,
}: {
  exercises: PickableExercise[]
  selected: PickableExercise | null
  onSelect: (exercise: PickableExercise) => void
  notFound: ReactNode
}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  return (
    <>
      <input type="hidden" name="exerciseId" value={selected?.id ?? ''} />
      <ChoiceButton
        label="Упражнение"
        placeholder="Выбери упражнение"
        value={selected && { title: selected.name, subtitle: detailsOf(selected) }}
        onClick={() => setOpen(true)}
      />

      {open && (
        <ExerciseSheet
          ref={sheet}
          title="Упражнение"
          exercises={exercises}
          notFound={notFound}
          onClose={() => setOpen(false)}
        >
          {(e, text) => (
            <button
              key={e.id}
              type="button"
              aria-current={e.id === selected?.id || undefined}
              onClick={() => {
                onSelect(e)
                sheet.current?.close()
              }}
              className={ROW}
            >
              {text}
              {e.id === selected?.id && <Icon name="check" className="text-accent" />}
            </button>
          )}
        </ExerciseSheet>
      )}
    </>
  )
}
