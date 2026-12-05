import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, redirect, useRouterState } from '@tanstack/react-router'
import { sessionStore } from '@/shared/api/session-store'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { AuthDialog } from '@/features/auth/auth-dialog'
import { AuthSearch } from '@/features/auth/auth-search'
import { SessionExpiredDialog } from '@/features/auth/session-expired-dialog'
import { Footer } from '@/shared/components/footer'
import { Header, MobileTabBar } from '@/shared/components/header'
import { NotFound } from '@/shared/components/states'
import { useRealtimeSync } from '@/shared/realtime/use-realtime-sync'
import { Toaster } from '@/shared/ui/toaster'

const MockPanel = lazy(() => import('@/shared/components/mock-panel'))

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  validateSearch: AuthSearch, // ?auth=login|register abre o dialog de autenticação em qualquer rota
  // já autenticado chegando com ?auth=… (link antigo, refresh): vai direto ao destino
  beforeLoad: ({ search, location }) => {
    if (search.auth && sessionStore.current) throw redirect({ href: search.redirect?.startsWith('/') ? search.redirect : location.pathname })
  },
  component: RootLayout,
  notFoundComponent: () => <NotFound />,
})

/** Move o foco para o conteúdo a cada navegação (leitores de tela anunciam a nova página). */
function useFocusOnNavigate() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    main.current?.focus({ preventScroll: true })
  }, [pathname])
  return main
}

function RootLayout() {
  useRealtimeSync()
  const main = useFocusOnNavigate()
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-ink">Pular para o conteúdo</a>
      <Header />
      <main id="conteudo" ref={main} tabIndex={-1} className="outline-none">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
      <Toaster />
      <AuthDialog />
      <SessionExpiredDialog />
      {import.meta.env.VITE_ENABLE_MOCKS === 'true' && <Suspense><MockPanel /></Suspense>}
    </>
  )
}
