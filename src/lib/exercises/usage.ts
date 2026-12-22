/**
 * Частые упражнения наверх: их выбирают почти каждый раз, а редкие ищут.
 *
 * usage — в скольких тренировках упражнение делали, см. exerciseUsage. Чего
 * не делали ни разу, там нет, и оно идёт в конец. Равные остаются в том порядке,
 * в каком пришли, — запросы отдают каталог по алфавиту.
 */
export function byUsage<T extends { id: string }>(
  exercises: T[],
  usage: ReadonlyMap<string, number>,
): T[] {
  const times = (e: T) => usage.get(e.id) ?? 0
  return exercises.toSorted((a, b) => times(b) - times(a))
}
