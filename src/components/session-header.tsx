import { time } from '@/lib/dates'
import { finishSession } from '@/lib/session/actions'
import { SubmitButton } from '@/components/submit-button'
import { PageHeader } from '@/components/ui/page'

export function SessionHeader({
  session,
}: {
  session: { id: string; gymName: string; startedAt: Date }
}) {
  return (
    <PageHeader
      back={{ href: '/', label: 'Тренировки' }}
      title={session.gymName}
      description={`Начата в ${time(session.startedAt)}`}
      action={
        <form action={finishSession}>
          <input type="hidden" name="sessionId" value={session.id} />
          <SubmitButton variant="secondary" size="sm">
            Завершить
          </SubmitButton>
        </form>
      }
    />
  )
}
