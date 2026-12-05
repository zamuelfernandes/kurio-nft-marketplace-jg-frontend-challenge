import { useSyncExternalStore } from 'react'
import { sessionStore } from '@/shared/api/session-store'
import type { Session } from '@/shared/contracts'

/** Sessão atual, reativa (re-renderiza ao logar/deslogar/expirar). */
export function useSession(): Session | null {
  return useSyncExternalStore((cb) => sessionStore.subscribe(cb), () => sessionStore.current)
}

/** Dono do carrinho: usuário autenticado ou id do visitante. */
export const cartOwner = () => sessionStore.current?.user.id ?? sessionStore.guestCartId
