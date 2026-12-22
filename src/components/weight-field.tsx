'use client'

import { useState } from 'react'
import type { Raise } from '@/lib/engine'
import { Choices } from '@/components/ui/choices'
import { Field, Select } from '@/components/ui/field'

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
  const [weight, setWeight] = useState<number | null>(current)

  return (
    <>
      {raise && current != null && (
        <div className="col-span-full">
          <Choices
            label={`${raise.reason}. Прибавить?`}
            options={[
              { value: current, label: `Оставить ${current}` },
              { value: raise.weight.weight, label: `Взять ${raise.weight.weight}` },
            ]}
            value={weight}
            onChange={setWeight}
          />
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
