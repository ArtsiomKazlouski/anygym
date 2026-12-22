'use client'

import type { ComponentProps } from 'react'
import { CONTROL, NORMAL } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'

/**
 * Поиск по списку на экране. Подписи над ним нет, поэтому нужен aria-label.
 *
 * Список отфильтрован уже по ходу набора, и ввод только убирает клавиатуру.
 * Без этого он отправил бы форму, внутри которой поиск оказался.
 */
export function SearchInput(
  props: Omit<ComponentProps<'input'>, 'className' | 'type'> & { 'aria-label': string },
) {
  return (
    <span className="relative block">
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.currentTarget.blur()
        }}
        {...props}
        type="search"
        className={`${CONTROL} appearance-none pr-3 pl-10 ${NORMAL}`}
      />
    </span>
  )
}
