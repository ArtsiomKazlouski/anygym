/**
 * План, который подставить в форму новой тренировки: тот, что дольше всех не делали.
 *
 * Так планы идут по очереди без отдельной памяти о том, чья она: пропущенный
 * день ничего не сдвигает, выбранный руками другой план очередь не ломает.
 *
 * lastDone — когда план делали в последний раз, см. templatesLastDone. Плана,
 * которого не делали ни разу, там нет, и он идёт первым. Среди равных — первый
 * в списке.
 */
export function defaultTemplateId(
  templates: { id: string }[],
  lastDone: { templateId: string | null; at: Date }[],
): string | undefined {
  const doneAt = new Map(lastDone.map((d) => [d.templateId, d.at.getTime()]))
  const at = (t: { id: string }) => doneAt.get(t.id) ?? -Infinity

  let oldest = templates[0]
  for (const t of templates) if (at(t) < at(oldest)) oldest = t
  return oldest?.id
}
