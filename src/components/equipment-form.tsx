import { SubmitButton } from '@/components/submit-button'
import { ActionForm } from '@/components/action-form'
import { HintMore } from '@/components/ui/disclosure'
import { Field, Input, Select } from '@/components/ui/field'
import { formatLadder } from '@/lib/equipment/ladder'
import type { ModelCard } from '@/lib/equipment/columns'
import type { FormResult } from '@/lib/form'

/**
 * Карточка железки. Одна форма на создание и на правку — поля те же.
 *
 * Сетка весов здесь не украшение: по ней движок решает, какой вес вообще
 * можно назвать, и из неё же строится барабан выбора. Пустое поле означает
 * «не знаю» и оставляет ручной ввод, а не ноль.
 */
export function EquipmentForm({
  action,
  model,
  types,
  gymId,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<FormResult>
  model?: ModelCard
  /** Типы тренажёров: сетка весов у железки своя, а тип — общий. */
  types: { id: string; name: string }[]
  gymId?: string
  submitLabel: string
}) {
  return (
    <ActionForm action={action}>
      {model && <input type="hidden" name="modelId" value={model.id} />}
      {gymId && <input type="hidden" name="gymId" value={gymId} />}

      <Field label="Название" hint="Как ты его узнаёшь: «жим от груди Technogym, синий»">
        <Input name="name" required defaultValue={model?.name ?? ''} />
      </Field>

      <Field label="Тип тренажёра" hint="Один список на все залы">
        <Select name="typeId" required defaultValue={model?.typeId ?? types[0]?.id ?? ''}>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <Field label="Единицы">
          <Select name="units" defaultValue={model?.units ?? 'kg'}>
            <option value="kg">кг</option>
            <option value="lb">фунты</option>
          </Select>
        </Field>
        <Field label="Гриф">
          <Input name="barWeight" inputMode="decimal" defaultValue={model?.barWeight ?? ''} />
        </Field>
        <Field label="Шаг" hint="Насколько меняется вес за ступень">
          <Input name="step" inputMode="decimal" defaultValue={model?.step ?? ''} />
        </Field>
        <Field label="Шаг подводящих" hint="Пусто — как обычный">
          <Input name="rampStep" inputMode="decimal" defaultValue={model?.rampStep ?? ''} />
        </Field>
        <Field label="Минимум" hint="0 — без отягощения">
          <Input name="minWeight" inputMode="decimal" defaultValue={model?.minWeight ?? ''} />
        </Field>
        <Field label="Максимум">
          <Input name="maxWeight" inputMode="decimal" defaultValue={model?.maxWeight ?? ''} />
        </Field>
      </div>

      <Field
        label="Ряд весов"
        hint="Для гантелей. Короткой записью: «1-10, 12-40 через 2», дробные через точку: 2.5. Заполнено — шаг и границы не нужны"
      >
        <Input
          name="ladder"
          defaultValue={formatLadder(model?.ladder)}
          placeholder="1-10, 12-40 через 2"
        />
      </Field>

      <HintMore label="Турник и брусья">
        Если иногда вешаешь блины — выбирай «Блины», минимум 0 и шаг равный самому лёгкому
        блину. Ноль будет означать работу со своим весом, остальное — добавку. «Свой вес» ставь,
        только если отягощение не используешь никогда: сетки весов у него нет, и расти можно
        лишь в повторах.
      </HintMore>

      <Field label="Заметка">
        <Input name="notes" defaultValue={model?.notes ?? ''} />
      </Field>

      <SubmitButton>{submitLabel}</SubmitButton>
    </ActionForm>
  )
}
