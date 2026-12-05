import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionStore } from '@/shared/api/session-store'

/**
 * Layout "sem caminho" que protege as rotas privadas (S2): checkout, pedidos, perfil, carteiras, favoritos.
 * Acesso direto sem sessão → início com o dialog de login aberto (?auth=login&redirect=<rota>); após entrar, volta para cá.
 * Navegações internas (ex.: carrinho → pagamento) abrem o dialog na própria página, antes de chegar aqui.
 */
export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ location }) => {
    if (!sessionStore.current) throw redirect({ to: '/', search: { auth: 'login', redirect: location.href } })
  },
  component: Outlet,
})
