'use client'

import { useEffect, useId, type ReactNode, type RefObject } from 'react'
import { buttonStyles } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

/**
 * Лист поверх экрана: выбор, которому тесно в поле формы.
 *
 * Шириной с приложение и на всю высоту. Шапка стоит на месте, прокручивается
 * только содержимое, экран под листом не двигается (см. globals.css).
 *
 * Рисовать его, только пока открыт: {open && <Sheet …/>}. Тогда поиск
 * и прокрутка каждый раз начинаются заново, а закрытый лист ничего не весит.
 * Закрывать через ref.current?.close(): так фокус вернётся на кнопку, которая
 * его открыла, а onClose уберёт лист из разметки.
 */
export function Sheet({
  ref,
  title,
  header,
  onClose,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>
  title: string
  /** Что не уезжает при прокрутке — обычно SearchInput. */
  header?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [ref])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="mx-auto h-dvh max-h-none w-full max-w-md flex-col bg-surface text-ink open:flex"
    >
      <div className="flex flex-col gap-2 border-b border-line px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pb-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-title font-semibold">
            {title}
          </h2>
          {/* Раньше header по порядку: фокус при открытии получает первый,
              а фокус в поиске поднял бы клавиатуру на полсписка. */}
          <button
            type="button"
            aria-label="Закрыть"
            onClick={() => ref.current?.close()}
            className={`-mr-3 ${buttonStyles({ variant: 'ghost', size: 'icon' })}`}
          >
            <Icon name="close" />
          </button>
        </div>
        {header}
      </div>

      <div className="flex-1 divide-y divide-line overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom,0px)]">
        {children}
      </div>
    </dialog>
  )
}
