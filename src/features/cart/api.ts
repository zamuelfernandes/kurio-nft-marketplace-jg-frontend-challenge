import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { request } from '@/shared/api/http'
import { qk } from '@/shared/api/query-keys'
import { Cart, type AddToCartInput } from '@/shared/contracts'
import { cartOwner, useSession } from '@/features/auth/session'

export const cartApi = {
  get: (signal?: AbortSignal) => request(Cart, { url: '/cart', signal }),
  add: (input: AddToCartInput) => request(Cart, { method: 'POST', url: '/cart/items', data: input }),
  setQuantity: (itemId: string, quantity: number) => request(Cart, { method: 'PATCH', url: `/cart/items/${encodeURIComponent(itemId)}`, data: { quantity } }),
  remove: (itemId: string) => request(Cart, { method: 'DELETE', url: `/cart/items/${encodeURIComponent(itemId)}` }),
  applyCoupon: (code: string) => request(Cart, { method: 'PUT', url: '/cart/coupon', data: { code } }),
  removeCoupon: () => request(Cart, { method: 'DELETE', url: '/cart/coupon' }),
}

export const cartQuery = (owner: string) => queryOptions({ queryKey: qk.cart(owner), queryFn: ({ signal }) => cartApi.get(signal), staleTime: 10_000 })

export function useCart() {
  const session = useSession()
  return useQuery(cartQuery(session?.user.id ?? cartOwner()))
}

/** Toda mutation do carrinho devolve o carrinho atualizado → grava direto no cache (sem refetch extra). */
function useCartMutation<V>(fn: (v: V) => Promise<Cart>, success?: (v: V) => string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (cart, v) => {
      queryClient.setQueryData(qk.cart(cartOwner()), cart)
      const message = success?.(v)
      if (message) toast.success(message)
    },
  })
}

export const useAddToCart = () => useCartMutation(cartApi.add, () => 'Adicionado ao carrinho.')
export const useSetCartQuantity = () => useCartMutation(({ itemId, quantity }: { itemId: string; quantity: number }) => cartApi.setQuantity(itemId, quantity))
export const useRemoveCartItem = () => useCartMutation(cartApi.remove, () => 'Item removido do carrinho.')
export const useApplyCoupon = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cartApi.applyCoupon,
    meta: { silent: true }, // erro aparece junto ao campo do cupom
    onSuccess: (cart) => { queryClient.setQueryData(qk.cart(cartOwner()), cart); toast.success('Cupom aplicado.') },
  })
}
export const useRemoveCoupon = () => useCartMutation(() => cartApi.removeCoupon(), () => 'Cupom removido.')
