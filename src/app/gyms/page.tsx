import { SubmitButton } from '@/components/submit-button'
import { ActionForm } from '@/components/action-form'
import { AddDisclosure } from '@/components/ui/disclosure'
import { Field, Input } from '@/components/ui/field'
import { Page, PageHeader } from '@/components/ui/page'
import { Empty, List, ListLink } from '@/components/ui/surface'
import { requireUser } from '@/lib/access'
import { createGym } from '@/lib/equipment/actions'
import { gymsWithCounts } from '@/lib/equipment/queries'

export default async function GymsPage() {
  const userId = await requireUser()

  const list = await gymsWithCounts(userId)

  return (
    <Page nav="/gyms">
      <PageHeader title="Залы" />

      <div className="flex flex-col gap-3">
        {list.length === 0 ? (
          <Empty>Залов пока нет — добавь тот, куда ходишь.</Empty>
        ) : (
          <List>
            {list.map((g) => (
              <ListLink
                key={g.id}
                href={`/gyms/${g.id}`}
                title={g.name}
                subtitle={g.note}
                value={`${g.equipment} ед.`}
              />
            ))}
          </List>
        )}

        <AddDisclosure label="Добавить зал">
          <ActionForm action={createGym}>
            <Field label="Название">
              <Input name="name" required placeholder="Как ты его называешь" />
            </Field>
            <Field label="Заметка">
              <Input name="note" placeholder="Например адрес" />
            </Field>
            <SubmitButton>Создать</SubmitButton>
          </ActionForm>
        </AddDisclosure>
      </div>
    </Page>
  )
}
