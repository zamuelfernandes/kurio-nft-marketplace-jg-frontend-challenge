import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { AuthPage } from '@/features/auth/auth-page'
import { sessionStore } from '@/shared/api/session-store'

export const Route = createFileRoute('/register')({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    if (sessionStore.current) throw redirect({ to: search.redirect?.startsWith('/') ? search.redirect : '/' })
  },
  component: RegisterRoute,
})

function RegisterRoute() {
  return <AuthPage mode="register" redirect={Route.useSearch().redirect} />
}
