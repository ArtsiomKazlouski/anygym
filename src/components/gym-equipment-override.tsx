import { SubmitButton } from '@/components/submit-button'
import { HintMore, MinorDisclosure } from '@/components/ui/disclosure'
import { Field, Input, Select, formStyles } from '@/components/ui/field'
import { formatLadder } from '@/lib/equipment/ladder'
import { unlinkEquipment, updateGymEquipment } from '@/lib/equipment/actions'
import type { equipmentModels, gymEquipment } from '@/db/schema'

type Link = typeof gymEquipment.$inferSelect
type Model = Omit<typeof equipmentModels.$inferSelect, 'photo' | 'photoMime'>

/** Что записано у модели: пустое поле зала означает именно это значение. */
function modelHint(value: string | number | null | undefined) {
  return value != null && value !== '' ? `У модели ${value}` : undefined
}

/**
 * Сетка этой железки именно в этом зале.
 *
 * Одна модель стоит в нескольких залах — так и задумано, ради переноса истории.
 * Но сетка у неё может отличаться: тот же модельный ряд бывает со стеком
 * в фунтах, у гантельного ряда другой верх. Пустое поле значит «как у модели».
 */
export function GymEquipmentOverride({
  link,
  model,
  gymId,
}: {
  link: Link
  model: Model
  gymId: string
}) {
  const hasOverride =
    link.unitsOverride != null ||
    link.stepOverride != null ||
    link.rampStepOverride != null ||
    link.minOverride != null ||
    link.maxOverride != null ||
    (link.ladderOverride?.length ?? 0) > 0

  return (
    <MinorDisclosure label={hasOverride ? 'В этом зале, есть отличия' : 'В этом зале'}>
      <form
        key={JSON.stringify([
          link.locationNote,
          link.unitsOverride,
          link.stepOverride,
          link.rampStepOverride,
          link.minOverride,
          link.maxOverride,
          link.ladderOverride,
        ])}
        action={updateGymEquipment}
        className={formStyles}
      >
        <input type="hidden" name="linkId" value={link.id} />
        <input type="hidden" name="gymId" value={gymId} />

        <Field label="Где стоит">
          <Input
            name="locationNote"
            placeholder="У окна, второй ряд"
            defaultValue={link.locationNote ?? ''}
          />
        </Field>

        <div className="grid grid-cols-[3fr_2fr] gap-3">
          <Field label="Единицы" hint={modelHint(model.units === 'kg' ? 'кг' : 'фунты')}>
            <Select name="unitsOverride" defaultValue={link.unitsOverride ?? ''}>
              <option value="">Как у модели</option>
              <option value="kg">кг</option>
              <option value="lb">фунты</option>
            </Select>
          </Field>
          <Field label="Шаг" hint={modelHint(model.step)}>
            <Input
              name="stepOverride"
              inputMode="decimal"
              defaultValue={link.stepOverride ?? ''}
            />
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Подводящие" hint={modelHint(model.rampStep)}>
            <Input
              name="rampStepOverride"
              inputMode="decimal"
              defaultValue={link.rampStepOverride ?? ''}
            />
          </Field>
          <Field label="Минимум" hint={modelHint(model.minWeight)}>
            <Input
              name="minOverride"
              inputMode="decimal"
              defaultValue={link.minOverride ?? ''}
            />
          </Field>
          <Field label="Максимум" hint={modelHint(model.maxWeight)}>
            <Input
              name="maxOverride"
              inputMode="decimal"
              defaultValue={link.maxOverride ?? ''}
            />
          </Field>
        </div>

        <Field label="Ряд весов" hint={modelHint(formatLadder(model.ladder) || null)}>
          <Input
            name="ladderOverride"
            placeholder="Как у модели"
            defaultValue={formatLadder(link.ladderOverride)}
          />
        </Field>

        <HintMore label="Что значит пустое поле">
          Пустое поле — «как у модели». История и настройки при этом общие: в том и смысл, чтобы
          не калиброваться заново. Меняешь единицы — задай и шаг с границами: числа модели
          записаны в её единицах и иначе будут прочитаны как чужие.
        </HintMore>
        <SubmitButton variant="secondary">Сохранить для этого зала</SubmitButton>
      </form>

      {/* Внутри, а не в строке: случайное нажатие при прокрутке списка
          убирало бы железку из зала без вопросов. */}
      <form action={unlinkEquipment} className="mt-1 text-center">
        <input type="hidden" name="linkId" value={link.id} />
        <input type="hidden" name="gymId" value={gymId} />
        <SubmitButton variant="danger" size="sm">
          Убрать из зала
        </SubmitButton>
      </form>
    </MinorDisclosure>
  )
}
