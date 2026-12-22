'use client'

import { useId } from 'react'
import { buttonStyles } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

/**
 * Вопрос с двумя ответами, один из которых уже выбран.
 *
 * Не отправляет форму, а только меняет выбор: согласиться с тем, что стоит,
 * можно, ничего не нажимая. Выбранный отмечен галочкой, а не одним цветом.
 */
export function Choices<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: [Option<T>, Option<T>]
  value: T | null
  onChange: (value: T) => void
}) {
  const labelId = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <p id={labelId} className="text-caption font-medium text-muted">
        {label}
      </p>
      <div role="group" aria-labelledby={labelId} className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const chosen = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={chosen}
              onClick={() => onChange(option.value)}
              className={
                buttonStyles({ variant: chosen ? 'tonal' : 'secondary', size: 'sm' }) +
                ' tabular-nums transition duration-75 active:scale-[0.97]'
              }
            >
              {chosen && <Icon name="check" />}
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type Option<T> = { value: T; label: string }
