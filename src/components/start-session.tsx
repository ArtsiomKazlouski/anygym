'use client'

import { useRef, useState } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { ChoiceButton, Field, Select, formStyles } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'
import { Sheet } from '@/components/ui/sheet'
import { RowText, rowStyles } from '@/components/ui/surface'
import { startSession } from '@/lib/session/actions'
import { NO_TEMPLATE } from '@/lib/session/template-choice'

/** lastDone — готовая подпись: дату пишет сервер, по часам человека. */
type TemplateOption = { id: string; name: string; lastDone?: string }

/**
 * Форма новой тренировки.
 *
 * План не подставлен: наверху списка только что сделанный, и начать его ещё раз
 * было бы легко по ошибке. Поэтому кнопка без выбора не выключена, а открывает
 * список: недоступная главная кнопка на первом экране выглядела бы поломкой.
 *
 * Выбор живёт здесь, пока форма на экране. Чтобы после начатой тренировки поле
 * снова было пустым, форме меняют key.
 */
export function StartSession({
  gyms,
  gymId,
  templates,
  live,
}: {
  gyms: { id: string; name: string }[]
  gymId: string | undefined
  templates: TemplateOption[]
  /** Тренировка уже идёт: главное на экране — вернуться в неё. */
  live: boolean
}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [templateId, setTemplateId] = useState(templates.length > 0 ? null : NO_TEMPLATE)

  const options: TemplateOption[] = [...templates, { id: NO_TEMPLATE, name: 'Без плана' }]
  const selected = options.find((t) => t.id === templateId)

  return (
    <form
      action={startSession}
      onSubmit={(e) => {
        if (selected) return
        e.preventDefault()
        setOpen(true)
      }}
      className={formStyles}
    >
      <Field label="Зал">
        {/* key: defaultValue читается один раз, а зал после тренировки другой. */}
        <Select key={gymId} name="gymId" defaultValue={gymId}>
          {gyms.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      </Field>

      <input type="hidden" name="templateId" value={selected?.id ?? ''} />
      <ChoiceButton
        label="План"
        placeholder="Выбери план"
        value={selected ? { title: selected.name, subtitle: selected.lastDone } : null}
        onClick={() => setOpen(true)}
      />

      <SubmitButton variant={live ? 'secondary' : 'primary'}>
        {live ? 'Начать новую' : 'Начать тренировку'}
      </SubmitButton>

      {open && (
        <Sheet ref={sheet} title="План" onClose={() => setOpen(false)}>
          {options.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={t.id === templateId || undefined}
              onClick={() => {
                setTemplateId(t.id)
                sheet.current?.close()
              }}
              className={`w-full text-left ${rowStyles}`}
            >
              <RowText full title={t.name} subtitle={t.lastDone} />
              {t.id === templateId && <Icon name="check" className="text-accent" />}
            </button>
          ))}
        </Sheet>
      )}
    </form>
  )
}
