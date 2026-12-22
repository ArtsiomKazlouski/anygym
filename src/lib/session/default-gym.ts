/**
 * Зал, который подставить в форму новой тренировки.
 *
 * Тот, где была последняя тренировка: залов у человека несколько, но ходит он
 * обычно в один. Убранный зал пропускаем и смотрим, где был до него.
 *
 * sessions — от последней к первой, как их отдаёт recentSessions.
 */
export function defaultGymId(
  gyms: { id: string }[],
  sessions: { gymId: string }[],
): string | undefined {
  const known = new Set(gyms.map((g) => g.id))
  return sessions.find((s) => known.has(s.gymId))?.gymId ?? gyms[0]?.id
}
