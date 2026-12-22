'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useActivity } from '@/components/activity'
import { buttonStyles } from '@/components/ui/button'
import { Page, PageHeader } from '@/components/ui/page'

/**
 * Экран на случай, когда не удалось что-то неожиданное: пропала связь или
 * упала база. Ошибки ввода сюда не доходят — их показывает сама форма.
 */
export default function ErrorScreen({ retry }: { retry: () => void }) {
  // Действие, которое привело сюда, не удалось — знака «готово» быть не должно.
  const { fail } = useActivity()
  useEffect(() => fail(), [fail])

  return (
    <Page>
      <PageHeader
        title="Не получилось"
        description="Проверь связь и попробуй ещё раз. Всё, что уже записано, на месте."
      />
      <div className="grid gap-3">
        <button type="button" onClick={retry} className={buttonStyles({})}>
          Попробовать ещё раз
        </button>
        <Link href="/" className={buttonStyles({ variant: 'secondary' })}>
          На главную
        </Link>
      </div>
    </Page>
  )
}
