'use client'

import { useId, useState } from 'react'
import type { Raise } from '@/lib/engine'
import { buttonStyles } from '@/components/ui/button'
import { Field, Select } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'

/**
 * Вес подхода барабаном и, если есть повод, выбор: оставить или прибавить.
 *
 * «Оставить» выбрано сразу, поэтому отказ ничего не стоит: человек просто
 * записывает подход. Спрашивать до записи значило бы требовать нажатия ради
 * ответа «нет», а на поддержании он нужен почти каждый раз.
 *
 * Кнопки и барабан — одно и то же число: нажал «Взять 32» — барабан на 32,
 * выбрал 32 в барабане — подсвечена та же кнопка. Отдельно согласие никуда
 * не отправляется: согласие — это подход, записанный с новым весом.
 */
export function WeightField({
  label,
  options,
  current,
  raise,
}: {
  label: string
  /** Веса, которые на этой железке есть. */
  options: number[]
  /** Вес из плана. null — его ещё нет, первый подход называет человек. */
  current: number | null
  raise: Raise | null
}) {
  const questionId = useId()
  const [weight, setWeight] = useState<number | null>(current)

  return (
    <>
      {raise && current != null && (
        <div className="col-span-full flex flex-col gap-1.5">
          <p id={questionId} className="text-caption font-medium text-muted">
            {raise.reason}. Прибавить?
          </p>
          <div role="group" aria-labelledby={questionId} className="grid grid-cols-2 gap-2">
            {[
              { value: current, label: `Оставить ${current}` },
              { value: raise.weight.weight, label: `Взять ${raise.weight.weight}` },
            ].map((choice) => {
              const chosen = choice.value === weight
              return (
                <button
                  key={choice.value}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => setWeight(choice.value)}
                  className={
                    buttonStyles({ variant: chosen ? 'tonal' : 'secondary', size: 'sm' }) +
                    ' tabular-nums transition duration-75 active:scale-[0.97]'
                  }
                >
                  {chosen && <Icon name="check" />}
                  {choice.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <Field label={label}>
        <Select
          figure
          name="weight"
          required
          value={weight ?? ''}
          onChange={(e) => setWeight(e.target.value === '' ? null : Number(e.target.value))}
        >
          {current == null && <option value="">—</option>}
          {options.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </Select>
      </Field>
    </>
  )
}
