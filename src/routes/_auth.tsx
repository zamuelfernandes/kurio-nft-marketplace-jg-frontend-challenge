import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionStore } from '@/shared/api/session-store'

/**
 * Layout "sem caminho" que protege as rotas privadas (S2): checkout, pedidos, perfil, carteiras, favoritos.
 * Sem sessão → /login?redirect=<rota atual>; após entrar, o usuário volta exatamente para cá.
 */
export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ location }) => {
    if (!sessionStore.current) throw redirect({ to: '/login', search: { redirect: location.href } })
  },
  component: Outlet,
})
