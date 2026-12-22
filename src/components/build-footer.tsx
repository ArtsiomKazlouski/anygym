'use client'

/**
 * Версия сборки с перезагрузкой в один тап.
 *
 * Service worker'а нет, приложение ничего не кэширует: любая настоящая
 * перезагрузка даёт свежую версию. Но в установленном приложении нет ни
 * адресной строки, ни кнопки обновления, а iOS при сворачивании усыпляет
 * страницу, а не закрывает — и пользователь видит то, что оставил.
 */
export function BuildFooter({ version }: { version: string }) {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="min-h-11 px-3 text-caption text-muted transition duration-75 active:scale-95"
    >
      Сборка {version}, обновить
    </button>
  )
}
