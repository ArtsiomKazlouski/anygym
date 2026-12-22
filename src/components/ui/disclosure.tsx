import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { rowStyles } from '@/components/ui/surface'

/**
 * Поворот шеврона завязан на свой details, а не на group-open: тот срабатывает
 * от любого открытого предка, и во вложенном блоке стрелка врала бы.
 */
const TURN = 'transition-transform duration-150 [details[open]>summary>&]:rotate-90'

/** Раскрывающаяся строка. Живёт внутри List. */
export function DisclosureRow({
  summary,
  children,
}: {
  summary: ReactNode
  children: ReactNode
}) {
  return (
    <details>
      <summary className={rowStyles}>
        {summary}
        <Icon name="chevron" className={`-mr-1 size-4 text-muted ${TURN}`} />
      </summary>
      <div className="px-4 pt-2 pb-4">{children}</div>
    </details>
  )
}

/** Строка «Добавить…»: одинаковая, раскрывает она форму или открывает лист. */
export const addRowStyles =
  'flex min-h-14 items-center gap-2 rounded-card px-4 text-body font-semibold text-accent ' +
  'transition-colors duration-75 active:bg-accent-soft'

/** «Добавить…»: форма, свёрнутая до одной строки, пока не понадобилась. */
export function AddDisclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="rounded-card bg-surface">
      <summary className={addRowStyles}>
        <Icon
          name="plus"
          className="transition-transform duration-150 [details[open]>summary>&]:rotate-45"
        />
        {label}
      </summary>
      <div className="px-4 pt-2 pb-4">{children}</div>
    </details>
  )
}

/** Второстепенное внутри формы или карточки. */
export function MinorDisclosure({
  label,
  children,
}: {
  label: ReactNode
  children: ReactNode
}) {
  return (
    <details>
      <summary className="-mx-1 flex min-h-11 items-center gap-1 rounded-control px-1 text-caption font-medium text-muted">
        <Icon name="chevron" className={`size-4 ${TURN}`} />
        <span className="min-w-0">{label}</span>
      </summary>
      <div className="pt-1">{children}</div>
    </details>
  )
}

/**
 * Длинное объяснение по требованию.
 *
 * Объяснять, как считается вес, нужно — но один раз, а не при каждом открытии
 * формы. Развёрнутые абзацы занимали места больше, чем сами поля.
 */
export function HintMore({
  label = 'Как это работает',
  children,
}: {
  label?: string
  children: ReactNode
}) {
  return (
    <details className="text-caption text-muted">
      <summary className="-my-2 inline-flex min-h-11 items-center gap-1 rounded-chip font-medium text-accent">
        <Icon name="info" className="size-4" />
        {label}
      </summary>
      <p className="pt-1.5">{children}</p>
    </details>
  )
}
