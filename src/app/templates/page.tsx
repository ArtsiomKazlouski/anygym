import { SubmitButton } from '@/components/submit-button'
import { AddDisclosure } from '@/components/ui/disclosure'
import { Field, Input, formStyles } from '@/components/ui/field'
import { Page, PageHeader } from '@/components/ui/page'
import { Empty, List, ListLink } from '@/components/ui/surface'
import { requireUser } from '@/lib/access'
import { createTemplate } from '@/lib/templates/actions'
import { templatesWithCounts } from '@/lib/templates/queries'

export default async function TemplatesPage() {
  const userId = await requireUser()

  const list = await templatesWithCounts(userId)

  return (
    <Page nav="/templates">
      <PageHeader
        title="Планы"
        description="Набор упражнений на одно посещение. В зале любой пункт можно отложить, заменить или пропустить."
      />

      <div className="flex flex-col gap-3">
        {list.length === 0 ? (
          <Empty>Планов пока нет — создай первый.</Empty>
        ) : (
          <List>
            {list.map((t) => (
              <ListLink
                key={t.id}
                href={`/templates/${t.id}`}
                title={t.name}
                value={`${t.items} упр.`}
              />
            ))}
          </List>
        )}

        <AddDisclosure label="Новый план">
          <form action={createTemplate} className={formStyles}>
            <Field label="Название">
              <Input name="name" required placeholder="Например «Грудь + бицепс»" />
            </Field>
            <SubmitButton>Создать</SubmitButton>
          </form>
        </AddDisclosure>
      </div>
    </Page>
  )
}
