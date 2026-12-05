import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { ApiError } from '@/shared/api/api-error'
import { request } from '@/shared/api/http'
import { qk } from '@/shared/api/query-keys'
import { Order, Quote, type CheckoutInput, type NetworkId } from '@/shared/contracts'
import { useSession } from '@/features/auth/session'

export const checkoutApi = {
  quote: (network: NetworkId, signal?: AbortSignal) => request(Quote, { url: '/checkout/quote', params: { network }, signal }),
  connectWallet: (walletId: string) => request(z.object({ walletId: z.string(), connected: z.boolean(), address: z.string(), network: z.string() }), { method: 'POST', url: `/me/wallets/${walletId}/connect` }),
  createOrder: (key: string, quoteVersion: string, checkout: CheckoutInput) =>
    request(Order, { method: 'POST', url: '/orders', data: { quoteVersion, checkout }, headers: { 'Idempotency-Key': key } }),
  order: (id: string, signal?: AbortSignal) => request(Order, { url: `/orders/${encodeURIComponent(id)}`, signal }),
  orders: (signal?: AbortSignal) => request(z.array(Order), { url: '/orders', signal }),
}

export function useCheckoutQuote(network: NetworkId) {
  const session = useSession()
  return useQuery(queryOptions({
    queryKey: qk.private.quote(session?.user.id ?? '-', network),
    queryFn: ({ signal }) => checkoutApi.quote(network, signal),
    enabled: !!session,
    staleTime: 0,
  }))
}

// ---------- idempotência (P4/R3) ----------
const ATTEMPT_KEY = 'kurio.checkout.attempt'
export const PENDING_ORDER_KEY = 'kurio.checkout.pendingOrder'

/**
 * A MESMA tentativa (mesma cotação + mesmos dados) reutiliza a mesma chave — inclusive após refresh ou timeout.
 * Conteúdo diferente (nova cotação após mudança de preço, outra carteira…) → nova chave.
 */
export function idempotencyKeyFor(fingerprint: string): string {
  const stored = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) ?? 'null') as { key: string; fingerprint: string } | null
  if (stored?.fingerprint === fingerprint) return stored.key
  const key = crypto.randomUUID()
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ key, fingerprint }))
  return key
}

export function useCreateOrder() {
  const queryClient = useQueryClient()
  const session = useSession()
  return useMutation({
    meta: { silent: true },
    mutationFn: async ({ quoteVersion, checkout }: { quoteVersion: string; checkout: CheckoutInput }) => {
      const key = idempotencyKeyFor(JSON.stringify({ quoteVersion, checkout }))
      // timeout/queda de rede: reenvia com a MESMA chave → o servidor devolve o mesmo pedido, sem duplicar (I9)
      for (let attempt = 0; ; attempt++) {
        try {
          return await checkoutApi.createOrder(key, quoteVersion, checkout)
        } catch (e) {
          const error = ApiError.from(e)
          if ((error.kind === 'timeout' || error.kind === 'network') && attempt < 2) continue
          throw error
        }
      }
    },
    onSuccess: (order) => {
      sessionStorage.setItem(PENDING_ORDER_KEY, order.id)
      queryClient.setQueryData(qk.private.order(session!.user.id, order.id), order)
    },
  })
}

/** Estado do pedido: tempo real via socket + polling de segurança enquanto pendente. */
export function useOrder(orderId: string) {
  const session = useSession()
  return useQuery({
    queryKey: qk.private.order(session?.user.id ?? '-', orderId),
    queryFn: ({ signal }) => checkoutApi.order(orderId, signal),
    enabled: !!session,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 3000 : false),
  })
}
