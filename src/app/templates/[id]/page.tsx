import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { SubmitButton } from '@/components/submit-button'
import { AddDisclosure, DisclosureRow } from '@/components/ui/disclosure'
import { Field, Input, formStyles } from '@/components/ui/field'
import { Icon } from '@/components/ui/icon'
import { Page, PageHeader, Section } from '@/components/ui/page'
import { Empty, List } from '@/components/ui/surface'
import { TemplateItemForm } from '@/components/template-item-form'
import {
  addTemplateItem,
  archiveTemplate,
  moveTemplateItem,
  removeTemplateItem,
  renameTemplate,
  updateTemplateItem,
} from '@/lib/templates/actions'
import { templateWithItems } from '@/lib/templates/queries'
import { MUSCLES, muscleTitle } from '@/lib/muscles'
import { leadToInput } from '@/lib/templates/parse'

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) redirect('/signin')

  const data = await templateWithItems(userId, id)
  if (!data) redirect('/templates')

  // Сколько рабочих подходов план даёт каждой мышце. Вопрос «не много ли
  // бицепса и совсем ли нет спины» задаётся при планировании, а не постфактум,
  // поэтому счёт стоит прямо здесь.
  const perMuscle = new Map<string, number>()
  for (const { item, exercise } of data.items) {
    // Подводка в объём не входит — она затем и подводка.
    perMuscle.set(exercise.muscleGroup, (perMuscle.get(exercise.muscleGroup) ?? 0) + item.sets)
  }
  const volume = MUSCLES.filter((m) => perMuscle.has(m.code))

  return (
    <Page nav="/templates">
      <PageHeader back={{ href: '/templates', label: 'Планы' }} title={data.template.name} />

      {volume.length > 0 && (
        <Section title="Рабочих подходов на мышцу">
          <ul className="flex flex-wrap gap-2">
            {volume.map((m) => (
              <li key={m.code} className="rounded-chip bg-surface px-2.5 py-1.5 text-body">
                {m.title}{' '}
                <span className="font-semibold tabular-nums">{perMuscle.get(m.code)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Упражнения">
        {data.items.length === 0 ? (
          <Empty>Пунктов пока нет — добавь первое упражнение.</Empty>
        ) : (
          <List>
            {data.items.map(({ item, exercise }, index) => {
              // Вес подводки, а не только её длина: «подводка 2» не отвечает
              // на вопрос, который к плану задают, — что вешать.
              const lead = leadToInput(exercise)
              const unit = exercise.leadPercents?.length ? ' %' : ''

              return (
                <DisclosureRow
                  key={item.id}
                  summary={
                    <>
                      <span className="w-5 shrink-0 self-start text-body text-muted tabular-nums">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-body font-medium text-pretty">
                          {exercise.name}
                        </span>
                        <span className="block text-caption text-muted">
                          {muscleTitle(exercise.muscleGroup)}
                          {lead && `, подводка ${lead}${unit}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-body font-semibold whitespace-nowrap tabular-nums">
                        {item.sets} × {exercise.targetReps}
                      </span>
                    </>
                  }
                >
                  <div className="-mx-3 mb-3 flex">
                    <form action={moveTemplateItem}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="direction" value="up" />
                      <SubmitButton variant="ghost" size="sm" disabled={index === 0}>
                        <Icon name="up" className="size-4" />
                        Выше
                      </SubmitButton>
                    </form>
                    <form action={moveTemplateItem}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="direction" value="down" />
                      <SubmitButton
                        variant="ghost"
                        size="sm"
                        disabled={index === data.items.length - 1}
                      >
                        <Icon name="lower" className="size-4" />
                        Ниже
                      </SubmitButton>
                    </form>
                    <form action={removeTemplateItem} className="ml-auto">
                      <input type="hidden" name="itemId" value={item.id} />
                      <SubmitButton variant="danger" size="sm">
                        Убрать
                      </SubmitButton>
                    </form>
                  </div>

                  <TemplateItemForm
                    key={JSON.stringify([item.exerciseId, item.sets, item.note])}
                    action={updateTemplateItem}
                    templateId={data.template.id}
                    item={item}
                    exercise={
                      data.catalog.find((e) => e.id === exercise.id) ?? {
                        id: exercise.id,
                        name: exercise.name,
                        modelName: 'Убрано из «Упражнений»',
                      }
                    }
                    catalog={data.catalog}
                    submitLabel="Сохранить пункт"
                  />
                </DisclosureRow>
              )
            })}
          </List>
        )}

        <AddDisclosure label="Добавить упражнение">
          {data.catalog.length === 0 ? (
            <p className="text-body text-muted">
              Сначала заведи упражнения — в разделе{' '}
              <Link href="/exercises" className="font-medium text-accent">
                «Упражнения»
              </Link>
              .
            </p>
          ) : (
            <>
              <TemplateItemForm
                key={data.items.length}
                action={addTemplateItem}
                templateId={data.template.id}
                catalog={data.catalog}
                submitLabel="Добавить"
              />
              <p className="mt-3 text-caption text-muted">
                Нужного упражнения нет в списке?{' '}
                <Link href="/exercises" className="font-medium text-accent">
                  Заведи его в «Упражнениях»
                </Link>{' '}
                и вернись сюда.
              </p>
            </>
          )}
        </AddDisclosure>
      </Section>

      <Section title="План">
        <List>
          <DisclosureRow
            summary={<span className="flex-1 text-body font-medium">Переименовать</span>}
          >
            <form key={data.template.name} action={renameTemplate} className={formStyles}>
              <input type="hidden" name="templateId" value={data.template.id} />
              <Field label="Название">
                <Input name="name" defaultValue={data.template.name} />
              </Field>
              <SubmitButton>Сохранить</SubmitButton>
            </form>
          </DisclosureRow>
        </List>

        <form action={archiveTemplate} className="text-center">
          <input type="hidden" name="templateId" value={data.template.id} />
          <SubmitButton variant="danger" size="sm">
            Убрать план
          </SubmitButton>
        </form>
      </Section>
    </Page>
  )
}
