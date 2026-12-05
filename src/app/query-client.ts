import { MutationCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from '@/shared/api/api-error'

/**
 * Política de cache, retry e sincronização (I12) — documentada também em ARCHITECTURE.md.
 * - staleTime 30 s: catálogo é "fresco" por 30 s; depois revalida em segundo plano (stale-while-revalidate).
 * - retry: até 2x com backoff, SÓ para falhas transitórias (rede, timeout, 5xx). Nunca 4xx.
 * - mutations: sem retry automático (o pedido tem idempotência própria).
 * - refetchOnWindowFocus: revalida ao voltar para a aba (dados de outra aba/tempo real perdido).
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (count, error) => ApiError.from(error).isTransient && count < 2,
        retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 4000),
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
    mutationCache: new MutationCache({
      // feedback de erro padrão (aria-live via toast); mutations podem sobrescrever com meta.silent
      onError: (error, _v, _c, mutation) => {
        if (mutation.meta?.silent) return
        const e = ApiError.from(error)
        if (e.code === 'VALIDATION_ERROR' && Object.keys(e.fieldErrors).length) return // erros exibidos nos campos
        if (e.isAuthError) return // tratado pelo fluxo de sessão expirada
        toast.error(e.message)
      },
    }),
  })
}

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { silent?: boolean }
  }
}
