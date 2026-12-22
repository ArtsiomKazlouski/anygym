'use client'

import { useRef, useState } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { Choices } from '@/components/ui/choices'
import { ChoiceButton, formStyles } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'
import { SearchInput } from '@/components/ui/search-input'
import { Sheet } from '@/components/ui/sheet'
import { RowText, rowStyles } from '@/components/ui/surface'
import { matchesQuery } from '@/lib/search'

const EXERCISES = [
  { title: 'Жим лёжа', subtitle: 'Штанга' },
  { title: 'Жим 45°', subtitle: 'Гантели' },
  { title: 'Тяга к поясу', subtitle: 'Нижний блок' },
  {
    title: 'Разгибание ног по одной с паузой в верхней точке',
    subtitle: 'Разгибание ног сидя',
  },
]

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
              placeholder="Название или тренажёр"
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
