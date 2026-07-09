import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { SignInButton } from '@/components/auth/SignInButton'

export default async function Home() {
  const session = await auth()
  if (session?.user?.id) redirect('/library')

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 dark:bg-black">
      <main className="flex w-full max-w-md flex-col items-center gap-8 text-center">
        <div className="flex flex-col items-center gap-3">
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Marginalia
          </h1>
          <p className="max-w-sm text-lg leading-8 text-zinc-500 dark:text-zinc-400">
            A quiet place to read. Bring your PDFs; we&apos;ll remember where you
            left off.
          </p>
        </div>
        <SignInButton />
      </main>
    </div>
  )
}
