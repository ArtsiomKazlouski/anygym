import Link from 'next/link'
import { BuildFooter } from '@/components/build-footer'
import { SignOut } from '@/components/sign-out'
import { LatestSession, SessionRow } from '@/components/session-list'
import { currentUser } from '@/lib/access'
import { defaultGymId } from '@/lib/session/default-gym'
import {
  listGyms,
  listTemplates,
  recentSessions,
  templatesLastDone,
} from '@/lib/session/queries'
import { recentTemplatesFirst } from '@/lib/session/template-choice'
import { weekdayLong } from '@/lib/dates'
import { StartSession } from '@/components/start-session'
import { Page, PageHeader, Section } from '@/components/ui/page'
import { Card, Empty, List } from '@/components/ui/surface'

/** На Vercel — короткий хэш коммита, локально — «локально». */
function buildVersion(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA
  return sha ? sha.slice(0, 7) : 'локально'
}

export default async function Home() {
  const { id: userId, email } = await currentUser()

  const [gyms, allTemplates, sessions, lastDone] = await Promise.all([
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
  const templates = recentTemplatesFirst(allTemplates, lastDone).map((t) => ({
    id: t.id,
    name: t.name,
    lastDone: t.lastDone ? weekdayLong(t.lastDone) : 'Ещё ни разу',
  }))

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
            <StartSession
              key={latest?.id}
              gyms={gyms}
              gymId={gymId}
              templates={templates}
              live={live}
            />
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
