/** Чтение полей формы в серверных действиях. */

/** Ответ действия с формой: пусто — получилось, иначе что исправить. */
export type FormResult = { error: string } | undefined

/** Введено то, чего нельзя сохранить. Текст увидит человек, поэтому он по-русски. */
export class InputError extends Error {}

/**
 * Разбирает форму. Ошибку ввода отдаёт значением: брошенную из действия Next
 * в проде заменяет общим текстом, и человек не узнал бы, что исправить.
 * Остальное — поломка, а не ввод, и летит дальше.
 */
export function readForm<T>(
  form: FormData,
  parse: (form: FormData) => T,
): { value: T; error?: undefined } | { value?: undefined; error: string } {
  try {
    return { value: parse(form) }
  } catch (e) {
    if (e instanceof InputError) return { error: e.message }
    throw e
  }
}

export const str = (form: FormData, key: string) => String(form.get(key) ?? '').trim()

/** Столько помещается в колонки с весом: пять знаков до запятой. */
const TOO_BIG = 100_000

/**
 * Пустое поле — это «не знаю», а не ноль: движок отличает одно от другого.
 * `label` — подпись поля на экране: по ней человек найдёт, где ошибся.
 */
export function num(form: FormData, key: string, label: string): number | null {
  const raw = str(form, key).replace(',', '.')
  if (!raw) return null
  const n = Number(raw)
  if (!Number.isFinite(n)) {
    throw new InputError(`В поле «${label}» нужно число, а там «${str(form, key)}»`)
  }
  if (Math.abs(n) >= TOO_BIG) throw new InputError(`В поле «${label}» слишком большое число`)
  return n
}

/** Значение из известного списка. null — пусто или такого в списке нет. */
export function oneOf<T extends string>(
  form: FormData,
  key: string,
  allowed: readonly T[],
): T | null {
  const raw = str(form, key)
  return allowed.find((v) => v === raw) ?? null
}
