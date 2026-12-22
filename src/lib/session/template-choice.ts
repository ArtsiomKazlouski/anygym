/**
 * Осознанный выбор «Без плана» в форме новой тренировки.
 *
 * Пустое значение занято: оно значит, что план ещё не выбран, и с ним
 * тренировка не начинается.
 */
export const NO_TEMPLATE = 'none'

/**
 * Планы для выбора: от последних к давним, ни разу не деланные — в конце.
 *
 * Дата идёт вместе с планом: заранее ничего не подставлено, и выбирают по ней.
 *
 * lastDone — когда план делали в последний раз, см. templatesLastDone. Равные
 * остаются в том порядке, в каком пришли, — listTemplates отдаёт по алфавиту.
 */
export function recentTemplatesFirst<T extends { id: string }>(
  templates: T[],
  lastDone: { templateId: string | null; at: Date }[],
): (T & { lastDone: Date | null })[] {
  const doneAt = new Map(lastDone.map((d) => [d.templateId, d.at]))
  return templates
    .map((t) => ({ ...t, lastDone: doneAt.get(t.id) ?? null }))
    .sort((a, b) => (b.lastDone?.getTime() ?? 0) - (a.lastDone?.getTime() ?? 0))
}
