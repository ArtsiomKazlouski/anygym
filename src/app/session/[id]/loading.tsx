import { Page } from '@/components/ui/page'

/**
 * Скелет на время перехода.
 *
 * Страница тренировки рендерится на сервере: между тапом по ссылке
 * и появлением экрана есть заметная пауза, в которую раньше не происходило
 * ничего. Вжатие ссылки тут не помогает — нужен именно немедленный отклик
 * на уровне маршрута.
 *
 * Полоса сверху та же, что и у серверных действий: один и тот же знак
 * «приложение занято» на все случаи, чтобы его не приходилось узнавать
 * заново. Она на чистом CSS и не ждёт ни гидратации, ни JS вообще.
 */
export default function Loading() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 z-50 h-1.5 overflow-hidden"
        style={{ top: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="anygym-running h-full bg-success" />
      </div>
      <Page>
        <div className="flex animate-pulse flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex h-11 items-center justify-between gap-3">
              <div className="h-5 w-28 rounded-chip bg-sunken" />
              <div className="h-11 w-28 rounded-control bg-sunken" />
            </div>
            <div className="h-8 w-56 rounded-chip bg-sunken" />
            <div className="h-5 w-32 rounded-chip bg-sunken" />
          </div>
          <div className="flex flex-col gap-3">
            <div className="h-80 rounded-card bg-surface" />
            <div className="h-56 rounded-card bg-surface" />
          </div>
        </div>
      </Page>
    </>
  )
}
