/**
 * Даты и время для показа.
 *
 * Страницы собирает сервер, а он на Vercel живёт по UTC. Без явного пояса
 * тренировка в семь вечера записывалась в историю шестичасовой, а начатая
 * после полуночи — вчерашней.
 */
const TIME_ZONE = 'Europe/Warsaw'

function formatter(options: Intl.DateTimeFormatOptions) {
  const format = new Intl.DateTimeFormat('ru', { timeZone: TIME_ZONE, ...options })
  return (date: Date) => format.format(date)
}

/** 22 декабря */
export const dayLong = formatter({ day: 'numeric', month: 'long' })

/** 22 дек. */
export const dayShort = formatter({ day: 'numeric', month: 'short' })

/** вторник, 22 декабря */
export const weekdayLong = formatter({ weekday: 'long', day: 'numeric', month: 'long' })

/** 19:05 */
export const time = formatter({ hour: '2-digit', minute: '2-digit' })

/** 22 декабря в 19:05 */
export const dayTimeLong = formatter({
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

/** 22 дек., 19:05 */
export const dayTimeShort = formatter({
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
