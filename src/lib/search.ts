/** «Ё» и «е» — одна буква: с телефона «ё» не набирают. */
const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е')

/**
 * Подходит ли строка под запрос: в ней есть каждое его слово, в любом порядке.
 *
 * Ищем куски слов, а не слова целиком: «гантел жим» должно находить жим
 * на гантелях уже на полуслове. Пустой запрос подходит всему.
 */
export function matchesQuery(text: string, query: string): boolean {
  const haystack = normalize(text)
  return normalize(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}
