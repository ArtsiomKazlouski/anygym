import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { EquipmentForm } from '@/components/equipment-form'
import { PhotoUpload } from '@/components/photo-upload'
import { photoUrl } from '@/lib/equipment/columns'
import { SubmitButton } from '@/components/submit-button'
import { AddDisclosure, DisclosureRow, HintMore } from '@/components/ui/disclosure'
import { Field, Input, formStyles } from '@/components/ui/field'
import { Page, PageHeader, Section } from '@/components/ui/page'
import { Card, Empty, List, RowText } from '@/components/ui/surface'
import {
  archiveExercise,
  createExerciseOn,
  saveSetup,
  updateEquipment,
  updateExercise,
} from '@/lib/equipment/actions'
import { allTypes, equipmentCard, exercisesPerMuscle } from '@/lib/equipment/queries'
import { MuscleSelect } from '@/components/muscle-select'
import { LeadInField } from '@/components/lead-in-field'
import { muscleTitle } from '@/lib/muscles'

const SETUP_FIELDS = ['сиденье', 'спинка', 'хват', 'упор'] as const

export default async function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) redirect('/signin')

  const [data, counts, types] = await Promise.all([
    equipmentCard(userId, id),
    exercisesPerMuscle(userId),
    allTypes(userId),
  ])
  if (!data) redirect('/gyms')

  const settings = data.setup?.settings ?? {}

  return (
    <Page nav="/gyms">
      <PageHeader
        back={
          data.inGyms[0]
            ? { href: `/gyms/${data.inGyms[0].id}`, label: data.inGyms[0].name }
            : { href: '/gyms', label: 'Залы' }
        }
        title={data.model.name}
        description={
          data.inGyms.length > 0
            ? `Стоит в: ${data.inGyms.map((g) => g.name).join(', ')}`
            : 'Ни в одном зале не отмечен'
        }
      />

      {/* Первыми — настройки: сюда приходят из тренировки, чтобы их выставить. */}
      <Section
        title="Настройки под тебя"
        description="То, что ты каждый раз выставляешь на глаз. Неверная высота сиденья — это не неудобство, а плечо."
      >
        <Card>
          {/* key — чтобы поля подхватили сохранённое: см. комментарий в item-card. */}
          <form
            key={data.setup?.updatedAt.toISOString() ?? 'new'}
            action={saveSetup}
            className={formStyles}
          >
            <input type="hidden" name="modelId" value={data.model.id} />
            <div className="grid grid-cols-2 gap-3">
              {SETUP_FIELDS.map((key) => (
                <Field
                  key={key}
                  label={<span className="block first-letter:uppercase">{key}</span>}
                >
                  <Input name={key} defaultValue={settings[key] ?? ''} />
                </Field>
              ))}
            </div>
            <Field label="Что ещё стоит помнить">
              <Input name="note" defaultValue={data.setup?.note ?? ''} />
            </Field>
            <SubmitButton>Сохранить настройки</SubmitButton>
          </form>
        </Card>
      </Section>

      <Section
        title="Сетка весов"
        description="Какие веса на этой железке вообще бывают. Не знаешь — оставь пустым, вес будешь вводить руками."
      >
        <Card>
          <EquipmentForm
            types={types}
            key={data.model.updatedAt.toISOString()}
            action={updateEquipment}
            model={data.model}
            submitLabel="Сохранить тренажёр"
          />
        </Card>
      </Section>

      <Section title="Упражнения">
        <HintMore label="Почему у каждого своя история">
          Прогрессия висит на упражнении, а не на железке: на одних и тех же гантелях жим под
          45° и бицепс — разные веса, и смешивать их истории нельзя. Целевые повторы тоже здесь:
          «тяга гантелей — двенадцать» верно в любом плане и в любом зале.
        </HintMore>

        {data.exercises.length === 0 ? (
          <Empty>Пока ни одного.</Empty>
        ) : (
          <List>
            {data.exercises.map((e) => (
              <DisclosureRow
                key={e.id}
                summary={
                  <RowText
                    title={e.name}
                    subtitle={`${muscleTitle(e.muscleGroup)}, ${e.targetReps} повт`}
                  />
                }
              >
                <form
                  key={`${e.name}-${e.muscleGroup}-${e.targetReps}-${e.leadKg}-${e.leadPercents}`}
                  action={updateExercise}
                  className={formStyles}
                >
                  <input type="hidden" name="exerciseId" value={e.id} />
                  <input type="hidden" name="modelId" value={data.model.id} />
                  <Field label="Название">
                    <Input name="name" required defaultValue={e.name} />
                  </Field>
                  <MuscleSelect counts={counts} defaultValue={e.muscleGroup} />
                  <Field label="Целевые повторы">
                    <Input name="targetReps" inputMode="numeric" defaultValue={e.targetReps} />
                  </Field>
                  <LeadInField item={e} />
                  <SubmitButton>Сохранить</SubmitButton>
                </form>

                <form action={archiveExercise} className="mt-2 text-center">
                  <input type="hidden" name="exerciseId" value={e.id} />
                  <input type="hidden" name="modelId" value={data.model.id} />
                  <SubmitButton variant="danger" size="sm">
                    Убрать упражнение
                  </SubmitButton>
                </form>
              </DisclosureRow>
            ))}
          </List>
        )}

        <AddDisclosure label="Новое упражнение">
          <form action={createExerciseOn} className={formStyles}>
            <input type="hidden" name="modelId" value={data.model.id} />
            <Field label="Название">
              <Input name="name" required />
            </Field>
            <MuscleSelect counts={counts} />
            <Field label="Целевые повторы">
              <Input name="targetReps" inputMode="numeric" placeholder="Обычно 12" />
            </Field>
            <LeadInField />
            <SubmitButton>Создать</SubmitButton>
          </form>
        </AddDisclosure>
      </Section>

      <Section
        title="Фото"
        description="Чтобы узнать в новом зале, что тренажёр тот же самый: без этого история между залами не переносится."
      >
        <Card>
          <PhotoUpload
            modelId={data.model.id}
            kind={data.type.kind}
            currentUrl={data.model.hasPhoto ? photoUrl(data.model) : null}
          />
        </Card>
      </Section>
    </Page>
  )
}
