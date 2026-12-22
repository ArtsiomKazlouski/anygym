import { SubmitButton } from '@/components/submit-button'
import { Field, Input, Select, formStyles } from '@/components/ui/field'
import type { templateItems } from '@/db/schema'

type Item = typeof templateItems.$inferSelect
type Exercise = { id: string; name: string; modelName: string }

/**
 * Пункт плана: упражнение и сколько его делать сегодня.
 *
 * Подводка и цель повторов сюда не входят — это свойства упражнения,
 * одинаковые в любом плане. Здесь только то, что зависит от дня.
 */
export function TemplateItemForm({
  action,
  templateId,
  item,
  catalog,
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>
  templateId: string
  item?: Item
  catalog: Exercise[]
  submitLabel: string
}) {
  return (
    <form action={action} className={formStyles}>
      <input type="hidden" name="templateId" value={templateId} />
      {item && <input type="hidden" name="itemId" value={item.id} />}

      <Field label="Упражнение">
        <Select name="exerciseId" required defaultValue={item?.exerciseId ?? ''}>
          <option value="" disabled>
            Выбери упражнение
          </option>
          {catalog.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name} · {e.modelName}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Рабочих подходов">
        <Input name="sets" inputMode="numeric" defaultValue={item?.sets ?? 3} />
      </Field>

      <Field label="Заметка">
        <Input name="note" defaultValue={item?.note ?? ''} />
      </Field>

      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  )
}
