import { HintMore } from '@/components/ui/disclosure'
import { Input, Select } from '@/components/ui/field'
import { leadToInput } from '@/lib/templates/parse'

type Lead = { leadKg: number[] | null; leadPercents: number[] | null }

/**
 * Подводка упражнения: чем греешься перед рабочими подходами.
 *
 * Два режима, и выбор между ними не про вкус, а про железку.
 * Килограммы — там, где ступень стоит блинов: на штанге хочется назвать
 * 60 и 80, а не получить 63.7. Проценты — там, где любая ступень бесплатна
 * (грузоблок, гантели): точное число неважно, а подводка едет за рабочим
 * весом сама, и править её руками не приходится.
 *
 * Полей два, поэтому это fieldset, а не label: подпись label достаётся только
 * первому полю, и второе для программы чтения с экрана осталось бы безымянным.
 */
export function LeadInField({ item }: { item?: Lead | null }) {
  const mode = item?.leadKg?.length ? 'kg' : item?.leadPercents?.length ? 'percent' : ''

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-caption font-medium text-muted">Подводка</legend>
      <div className="flex gap-2">
        <div className="w-28 shrink-0">
          <Select name="leadMode" aria-label="Подводка: в чём" defaultValue={mode}>
            <option value="">Нет</option>
            <option value="kg">В кг</option>
            <option value="percent">В %</option>
          </Select>
        </div>
        <div className="min-w-0 flex-1">
          <Input
            name="lead"
            aria-label="Подводка: ступени"
            inputMode="decimal"
            placeholder="60, 80"
            defaultValue={leadToInput(item)}
          />
        </div>
      </div>
      <HintMore label="Килограммы или проценты">
        Ступени перед рабочими подходами, по возрастанию. Повторы на них те же, что в
        упражнении. «В кг» — числа твои, приложение их не трогает; ставь там, где вес собирается
        из блинов. «В %» — доли рабочего веса, приложение считает само и кладёт на удобные
        ступени; ставь на грузоблоках и гантелях. Пусто в поле при выбранном режиме — подставлю
        60, 80.
      </HintMore>
    </fieldset>
  )
}
