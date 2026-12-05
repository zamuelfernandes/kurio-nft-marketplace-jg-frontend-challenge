import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { sessionStore } from '@/shared/api/session-store'

/** Atalho de URL: /register abre o dialog de autenticação sobre a página inicial (ver features/auth/auth-search.ts). */
export const Route = createFileRoute('/register')({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    const target = search.redirect?.startsWith('/') ? search.redirect : undefined
    if (sessionStore.current) throw redirect({ href: target ?? '/' })
    throw redirect({ to: '/', search: { auth: 'register', redirect: target } })
  },
})
