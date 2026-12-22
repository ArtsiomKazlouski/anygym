/** Чтение полей формы в серверных действиях. */

export const str = (form: FormData, key: string) => String(form.get(key) ?? '').trim()

/** Пустое поле — это «не знаю», а не ноль: движок отличает одно от другого. */
export function num(form: FormData, key: string): number | null {
  const raw = str(form, key).replace(',', '.')
  if (!raw) return null
  const n = Number(raw)
  if (!Number.isFinite(n)) throw new Error(`Не число в поле «${key}»: ${raw}`)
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
