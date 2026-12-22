import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { EquipmentForm } from '@/components/equipment-form'
import { GymEquipmentOverride } from '@/components/gym-equipment-override'
import { EquipmentThumb } from '@/components/equipment-icon'
import { photoUrl } from '@/lib/equipment/columns'
import { SubmitButton } from '@/components/submit-button'
import { AddDisclosure, DisclosureRow } from '@/components/ui/disclosure'
import { Field, Input, formStyles } from '@/components/ui/field'
import { Page, PageHeader, Section } from '@/components/ui/page'
import { Empty, List } from '@/components/ui/surface'
import { archiveGym, createEquipment, linkEquipment, renameGym } from '@/lib/equipment/actions'
import { allTypes, gymWithEquipment } from '@/lib/equipment/queries'

export default async function GymPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) redirect('/signin')

  const [data, types] = await Promise.all([gymWithEquipment(userId, id), allTypes(userId)])
  if (!data) redirect('/gyms')

  return (
    <Page nav="/gyms">
      <PageHeader
        back={{ href: '/gyms', label: 'Залы' }}
        title={data.gym.name}
        description={data.gym.note}
      />

      <Section title="Оборудование">
        {data.equipment.length === 0 ? (
          <Empty>Оборудования пока нет — добавь первый тренажёр.</Empty>
        ) : (
          <List>
            {data.equipment.map(({ link, model, exercises, typeName, kind }) => {
              const ladder = link.ladderOverride ?? model.ladder
              const step = link.stepOverride ?? model.step
              return (
                <div key={link.id} className="px-4 pt-3 pb-1">
                  <Link
                    href={`/equipment/${model.id}`}
                    className="flex items-center gap-3 rounded-control transition duration-75 active:scale-[0.98]"
                  >
                    {model.hasPhoto ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={photoUrl(model)}
                        alt=""
                        className="size-12 shrink-0 rounded-control object-cover"
                      />
                    ) : (
                      <EquipmentThumb kind={kind} className="size-12 shrink-0" />
                    )}
                    <span className="min-w-0 flex-1">
                      {/* Не обрезается: исполнения одного типа различаются концом названия. */}
                      <span className="block text-body font-medium text-pretty">
                        {model.name}
                      </span>
                      <span className="block text-caption text-muted">
                        {[
                          typeName !== model.name && typeName,
                          ladder?.length
                            ? `ряд из ${ladder.length}`
                            : step
                              ? `шаг ${step}`
                              : 'сетка не задана',
                          `${exercises} упр.`,
                          link.locationNote,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </span>
                  </Link>
                  <GymEquipmentOverride link={link} model={model} gymId={data.gym.id} />
                </div>
              )
            })}
          </List>
        )}

        {data.others.length > 0 && (
          <AddDisclosure label="Такая же железка из другого зала">
            <p className="text-caption text-muted">
              Если модель уже заведена в другом зале, привяжи её сюда — история и настройки
              перенесутся, калиброваться заново не придётся.
            </p>
            {/*
              Выбор картинками, а не списком: в чужом зале ты сверяешь железку
              глазами, а название помнишь хуже, чем как она выглядит.
            */}
            <form action={linkEquipment} className="mt-3 grid grid-cols-2 gap-3">
              <input type="hidden" name="gymId" value={data.gym.id} />
              {data.others.map((m) => (
                <SubmitButton
                  key={m.id}
                  variant="bare"
                  name="equipmentModelId"
                  value={m.id}
                  className="flex flex-col gap-1.5 rounded-control p-1 text-left active:bg-sunken"
                >
                  {m.hasPhoto ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={photoUrl(m)}
                      alt=""
                      className="aspect-square w-full rounded-control object-cover"
                    />
                  ) : (
                    <EquipmentThumb kind={m.kind} className="aspect-square w-full" />
                  )}
                  <span className="line-clamp-2 text-caption font-medium">{m.name}</span>
                </SubmitButton>
              ))}
            </form>
          </AddDisclosure>
        )}

        <AddDisclosure label="Новый тренажёр">
          <EquipmentForm
            action={createEquipment}
            types={types}
            gymId={data.gym.id}
            submitLabel="Создать"
          />
        </AddDisclosure>
      </Section>

      <Section title="Зал">
        <List>
          <DisclosureRow
            summary={<span className="flex-1 text-body font-medium">Название и заметка</span>}
          >
            <form
              key={`${data.gym.name}-${data.gym.note}`}
              action={renameGym}
              className={formStyles}
            >
              <input type="hidden" name="gymId" value={data.gym.id} />
              <Field label="Название">
                <Input name="name" required defaultValue={data.gym.name} />
              </Field>
              <Field label="Заметка">
                <Input
                  name="note"
                  placeholder="Например адрес"
                  defaultValue={data.gym.note ?? ''}
                />
              </Field>
              <SubmitButton>Сохранить</SubmitButton>
            </form>
          </DisclosureRow>
        </List>

        <form action={archiveGym} className="flex flex-col items-center text-center">
          <input type="hidden" name="gymId" value={data.gym.id} />
          <SubmitButton variant="danger" size="sm">
            Убрать зал
          </SubmitButton>
          <p className="text-caption text-balance text-muted">
            Перестанет предлагаться при старте. Проведённые тренировки останутся целыми.
          </p>
        </form>
      </Section>
    </Page>
  )
}
