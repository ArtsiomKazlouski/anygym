'use client'

import { useActionState, useEffect, useRef, type ReactNode } from 'react'
import { useActivity } from '@/components/activity'
import { formStyles } from '@/components/ui/field'
import type { FormResult } from '@/lib/form'

/**
 * Форма, которая говорит, что исправить.
 *
 * Действие отвечает `{ error }` — сообщение встаёт под кнопкой, и всё введённое
 * остаётся в полях. Обычной `<form>` такое действие не подходит по типу: забыть
 * показать ошибку не даст компилятор.
 */
export function ActionForm({
  action,
  className = formStyles,
  children,
}: {
  action: (formData: FormData) => Promise<FormResult>
  className?: string
  children: ReactNode
}) {
  const form = useRef<HTMLFormElement>(null)
  const message = useRef<HTMLParagraphElement>(null)
  const failed = useRef(false)
  const activity = useActivity()

  const [result, submit] = useActionState(async (_previous: unknown, formData: FormData) => {
    const next = await action(formData)
    failed.current = next !== undefined
    if (next) activity.fail()
    return next
  }, undefined)

  // React сам очищает форму после любого действия, и ошибка стоила бы всего
  // введённого. Событие reset отменяемое. Слушаем его напрямую: свои обработчики
  // React в этот момент отключает.
  useEffect(() => {
    const node = form.current
    const keep = (event: Event) => {
      if (failed.current) event.preventDefault()
    }
    node?.addEventListener('reset', keep)
    return () => node?.removeEventListener('reset', keep)
  }, [])

  // В длинной форме место под кнопкой бывает за нижней панелью. Ответ каждый раз
  // новый объект, поэтому и повтор той же ошибки снова покажет её.
  useEffect(() => {
    if (result) message.current?.scrollIntoView({ block: 'nearest' })
  }, [result])

  return (
    <form ref={form} action={submit} className={className}>
      {children}
      {result && (
        <p ref={message} role="alert" className="scroll-mb-24 text-body text-danger">
          {result.error}
        </p>
      )}
    </form>
  )
}
