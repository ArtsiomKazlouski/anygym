import Link from 'next/link'
import { BuildFooter } from '@/components/build-footer'
import { SignOut } from '@/components/sign-out'
import { LatestSession, SessionRow } from '@/components/session-list'
import { currentUser } from '@/lib/access'
import { startSession } from '@/lib/session/actions'
import { defaultGymId } from '@/lib/session/default-gym'
import { defaultTemplateId } from '@/lib/session/default-template'
import {
  listGyms,
  listTemplates,
  recentSessions,
  templatesLastDone,
} from '@/lib/session/queries'
import { SubmitButton } from '@/components/submit-button'
import { Field, Select, formStyles } from '@/components/ui/field'
import { Page, PageHeader, Section } from '@/components/ui/page'
import { Card, Empty, List } from '@/components/ui/surface'

/** На Vercel — короткий хэш коммита, локально — «локально». */
function buildVersion(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA
  return sha ? sha.slice(0, 7) : 'локально'
}

export default async function Home() {
  const { id: userId, email } = await currentUser()

  const [gyms, templates, sessions, lastDone] = await Promise.all([
    listGyms(userId),
    listTemplates(userId),
    recentSessions(userId),
    templatesLastDone(userId),
  ])

  // Последняя тренировка доступна всегда, а не только пока она не завершена:
  // раньше кнопка исчезала после «Завершить», и попасть в неё было нечем.
  const [latest, ...earlier] = sessions

  const live = latest != null && latest.endedAt == null
  const gymId = defaultGymId(gyms, sessions)
  const templateId = defaultTemplateId(templates, lastDone)

  return (
    <Page nav="/">
      <PageHeader title="Тренировки" />

      {latest && <LatestSession row={latest} />}

      <Section title={live ? 'Начать другую' : 'Новая тренировка'}>
        {gyms.length === 0 ? (
          <Empty>
            Залов пока нет —{' '}
            <Link href="/gyms" className="font-medium text-accent">
              заведи первый
            </Link>
            .
          </Empty>
        ) : (
          <Card>
            <form action={startSession} className={formStyles}>
              <Field label="Зал">
                {/* key: defaultValue читается один раз, а зал и план после тренировки другие. */}
                <Select key={gymId} name="gymId" defaultValue={gymId}>
                  {gyms.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="План">
                <Select key={templateId} name="templateId" defaultValue={templateId}>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                  <option value="">Без плана</option>
                </Select>
              </Field>

              {/* Пока идёт тренировка, главное на экране — вернуться в неё. */}
              <SubmitButton variant={live ? 'secondary' : 'primary'}>
                {live ? 'Начать новую' : 'Начать тренировку'}
              </SubmitButton>
            </form>
          </Card>
        )}
      </Section>

      {earlier.length > 0 && (
        <Section title="История">
          <List>
            {earlier.map((row) => (
              <SessionRow key={row.id} row={row} />
            ))}
          </List>
        </Section>
      )}

      <footer className="mt-auto flex flex-col items-center">
        <SignOut email={email} />
        <BuildFooter version={buildVersion()} />
      </footer>
    </Page>
  )
}
