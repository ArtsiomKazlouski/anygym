import { SubmitButton } from '@/components/submit-button'
import { WeightField } from '@/components/weight-field'
import { ActionForm } from '@/components/action-form'
import { MinorDisclosure } from '@/components/ui/disclosure'
import { Field, Input, Select } from '@/components/ui/field'
import { Notice } from '@/components/ui/surface'
import { gridOptions } from '@/lib/engine'
import { logSet } from '@/lib/session/actions'
import type { ItemPlan } from '@/lib/session/plan'
import { unitsLabel } from '@/lib/units'

/** Рабочий подход: «сколько осталось в запасе». По ответу предложим прибавить или нет. */
const FEEDBACK_WORKING = [
  { value: 'easy', label: 'Легко', hint: 'мог ещё 3+' },
  { value: 'on_target', label: 'В точку', hint: 'ещё 1–2' },
  { value: 'limit', label: 'На пределе', hint: 'без запаса' },
] as const

/**
 * Подводящий подход обязан быть лёгким — спрашивать про запас бессмысленно.
 * Вопрос здесь один: идём к запланированному верху или срезаем. Подписи
 * называют последствие, а не ощущение.
 */
const FEEDBACK_RAMP = [
  { value: 'on_target', label: 'По плану', hint: 'идём к верху' },
  { value: 'limit', label: 'Тяжелее, чем ждал', hint: 'верх срежем' },
] as const

/** Запись подхода: вес, повторы и чего он стоил. */
export function SetForm({
  itemId,
  plan,
  lastReps,
}: {
  itemId: string
  plan: ItemPlan
  lastReps: number | null
}) {
  const current = plan.current
  const role = current?.role ?? 'working'
  // Фидбек спрашиваем и на подводящих: по нему срезается остаток рампы.
  // На разминке не спрашиваем — она ни на что не влияет.
  const wantsFeedback = role !== 'warmup'
  const repHi = (current?.reps ?? [plan.repMin, plan.repMax])[1]
  // В цели показываем одно число — верх диапазона. Нижняя граница выводится
  // приложением и всплывает только в пояснении, когда вес снижается.
  const repTarget = `${repHi}`
  const weightLabel = `Вес, ${unitsLabel(current?.weight.units ?? plan.grid.units)}`

  // Вес выбирается барабаном из того, что на этой железке физически есть:
  // список строится из той же сетки, что и подсказки движка, поэтому
  // несуществующий вес выбрать невозможно.
  const weights = gridOptions(plan.grid, {
    around: current?.weight.weightKg,
    include: current?.weight.weight,
  })
  const repChoices = Array.from({ length: Math.max(30, repHi + 10) }, (_, i) => i + 1)

  const answers = role === 'ramp' ? FEEDBACK_RAMP : FEEDBACK_WORKING

  return (
    <ActionForm action={logSet}>
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="kind" value={role} />
      <input type="hidden" name="prescribedKg" value={current?.weight.weightKg ?? ''} />
      <input type="hidden" name="source" value={plan.prescription.source} />

      {plan.manualEntry && (
        <Notice>
          Веса по этому упражнению я ещё не знаю. Поставь сам и запиши подход — дальше буду
          вести сам, и в следующий раз вспомню.
        </Notice>
      )}

      <div className="grid grid-cols-[3fr_2fr] gap-3">
        {weights.length > 0 ? (
          <WeightField
            label={weightLabel}
            options={weights}
            current={current?.weight.weight ?? null}
            raise={plan.raise}
          />
        ) : (
          // Сетка железки неизвестна — остаётся ввод руками.
          <Field label={weightLabel}>
            <Input
              figure
              name="weight"
              type="number"
              inputMode="decimal"
              step="0.5"
              required
              placeholder="—"
              defaultValue={current?.weight.weight ?? ''}
            />
          </Field>
        )}
        <Field label={`Повторы, цель ${repTarget}`}>
          {/* Сколько вышло в прошлом подходе — вероятнее, чем верх диапазона. */}
          <Select figure name="reps" required defaultValue={lastReps ?? repHi}>
            {repChoices.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {wantsFeedback ? (
        <div className="flex flex-col gap-1.5">
          <p id={`feedback-${itemId}`} className="text-caption font-medium text-muted">
            {role === 'ramp'
              ? 'Подводящий. Идём дальше по плану?'
              : 'Сколько осталось в запасе?'}
          </p>
          {/* Ответы равноправны, поэтому одинаковы. В ряд, а не столбиком:
              все помещаются на экран вместе с весом. */}
          <div
            role="group"
            aria-labelledby={`feedback-${itemId}`}
            className={'grid gap-2 ' + (role === 'ramp' ? 'grid-cols-2' : 'grid-cols-3')}
          >
            {answers.map((f) => (
              <SubmitButton
                key={f.value}
                variant="tonal"
                name="feedback"
                value={f.value}
                className="min-h-16 flex-col !gap-0 !px-1.5"
              >
                <span className="text-body">{f.label}</span>
                <span className="text-caption font-normal text-muted">{f.hint}</span>
              </SubmitButton>
            ))}
          </div>
        </div>
      ) : (
        <SubmitButton>Записал</SubmitButton>
      )}

      <MinorDisclosure label="Было больно">
        <Field
          label="Где именно"
          hint="Заполни поле и нажми любую кнопку выше — подход запишется с отметкой. Прогрессия по этому упражнению встанет на паузу."
        >
          <Input name="painZone" placeholder="Плечо, поясница…" />
        </Field>
      </MinorDisclosure>
    </ActionForm>
  )
}
