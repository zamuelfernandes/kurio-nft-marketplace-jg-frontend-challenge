import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request, send } from '@/shared/api/http'
import { qk } from '@/shared/api/query-keys'
import { sessionStore } from '@/shared/api/session-store'
import { Cart, Session, type LoginInput, type RegisterInput } from '@/shared/contracts'
import { realtime } from '@/shared/realtime/realtime-client'

export const authApi = {
  login: (input: LoginInput) => request(Session, { method: 'POST', url: '/auth/login', data: input }),
  register: (input: RegisterInput) => request(Session, { method: 'POST', url: '/auth/register', data: input }),
  session: () => request(Session, { url: '/auth/session' }),
  logout: () => send({ method: 'POST', url: '/auth/logout' }),
  mergeCart: () => request(Cart, { method: 'POST', url: '/cart/merge' }),
}

/**
 * Entrada na conta (login ou cadastro): grava a sessão, une o carrinho do visitante (K2),
 * descarta dados privados de qualquer sessão anterior e reconecta o tempo real com o novo token.
 */
function useSignIn<I>(fn: (input: I) => Promise<Session>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    meta: { silent: true }, // erros exibidos no próprio formulário
    onSuccess: async (session) => {
      queryClient.removeQueries({ queryKey: qk.private.all })
      sessionStore.set(session)
      const cart = await authApi.mergeCart().catch(() => null)
      sessionStore.resetGuestCart()
      if (cart) queryClient.setQueryData(qk.cart(session.user.id), cart)
      realtime.connect(session.token)
    },
  })
}

export const useLogin = () => useSignIn(authApi.login)
export const useRegister = () => useSignIn(authApi.register)

/** Logout limpa cache privado e encerra subscriptions da sessão (S5/RT5). */
export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authApi.logout().catch(() => undefined),
    onSettled: () => {
      sessionStore.clear('logout')
      queryClient.clear()
      realtime.connect(null)
    },
  })
}
