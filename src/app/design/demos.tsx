'use client'

import { useRef, useState } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { ActionForm } from '@/components/action-form'
import { Choices } from '@/components/ui/choices'
import { ChoiceButton, Field, Input, formStyles } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'
import { SearchInput } from '@/components/ui/search-input'
import { Sheet } from '@/components/ui/sheet'
import { RowText, rowStyles } from '@/components/ui/surface'
import { matchesQuery } from '@/lib/search'

const EXERCISES = [
  { title: 'Жим лёжа', subtitle: 'Грудь · Штанга' },
  { title: 'Жим 45°', subtitle: 'Грудь · Гантели' },
  { title: 'Тяга к поясу', subtitle: 'Спина · Нижний блок' },
  {
    title: 'Разгибание ног по одной с паузой в верхней точке',
    subtitle: 'Квадрицепс · Разгибание ног сидя',
  },
]

export function ActionFormDemo() {
  return (
    <ActionForm
      action={async (form) =>
        Number(form.get('step')) > 0
          ? undefined
          : { error: `В поле «Шаг» нужно число, а там «${form.get('step')}»` }
      }
    >
      <Field label="Шаг">
        <Input name="step" inputMode="decimal" defaultValue="пять" />
      </Field>
      <SubmitButton>Сохранить</SubmitButton>
    </ActionForm>
  )
}

export function ChoicesDemo() {
  const [weight, setWeight] = useState<number | null>(30)
  return (
    <Choices
      label="Было легко. Прибавить?"
      options={[
        { value: 30, label: 'Оставить 30' },
        { value: 32, label: 'Взять 32' },
      ]}
      value={weight}
      onChange={setWeight}
    />
  )
}

export function SheetDemo() {
  const sheet = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<(typeof EXERCISES)[number] | null>(null)

  return (
    <>
      <ChoiceButton
        label="Упражнение"
        placeholder="Выбери упражнение"
        value={selected}
        onClick={() => setOpen(true)}
      />
      {open && (
        <Sheet
          ref={sheet}
          title="Упражнение"
          onClose={() => {
            setOpen(false)
            setQuery('')
          }}
          header={
            <SearchInput
              aria-label="Поиск упражнения"
              placeholder="Название, мышца, тренажёр"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          }
        >
          {EXERCISES.filter((e) => matchesQuery(`${e.title} ${e.subtitle}`, query)).map((e) => (
            <button
              key={e.title}
              type="button"
              onClick={() => {
                setSelected(e)
                sheet.current?.close()
              }}
              className={`w-full text-left ${rowStyles}`}
            >
              <RowText full title={e.title} subtitle={e.subtitle} />
              {e === selected && <Icon name="check" className="text-accent" />}
            </button>
          ))}
        </Sheet>
      )}
    </>
  )
}

/** Отправка понарошку: полторы секунды работы и ничего не записано. */
export function BusyDemo() {
  return (
    <form action={() => new Promise((done) => setTimeout(done, 1500))} className={formStyles}>
      <SubmitButton>Нажми — покажу отправку</SubmitButton>
    </form>
  )
}
