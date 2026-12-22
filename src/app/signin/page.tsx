import { signIn } from '@/auth'
import { SubmitButton } from '@/components/submit-button'

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <div className="text-center">
        <h1 className="text-headline font-bold">anygym</h1>
        <p className="mt-2 text-body text-balance text-muted">
          Тренировки в любом зале, вес — по твоей истории
        </p>
      </div>

      <form
        action={async () => {
          'use server'
          await signIn('google', { redirectTo: '/' })
        }}
      >
        <SubmitButton>Войти через Google</SubmitButton>
      </form>
    </main>
  )
}
