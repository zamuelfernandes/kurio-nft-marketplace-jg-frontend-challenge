import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { qk } from '@/shared/api/query-keys'
import { sessionStore } from '@/shared/api/session-store'
import type { Cart, NftDetail, NftPage, NftSummary, NftUpdatedEvent, Order } from '@/shared/contracts'
import { formatEth } from '@/shared/lib/format'
import { realtime } from './realtime-client'

/** Aplica o patch só se o evento for mais novo que o dado em cache (nunca regride — RT3). */
function patchNft<T extends NftSummary>(nft: T, e: NftUpdatedEvent): T {
  if (nft.id !== e.resourceId || nft.version >= e.version) return nft
  const patched = { ...nft, priceEth: e.data.priceEth, compareAtPriceEth: e.data.compareAtPriceEth, isAvailable: e.data.isAvailable, version: e.version }
  return ('editions' in nft ? { ...patched, editions: e.data.editions } : patched) as T
}

function applyNftUpdate(queryClient: QueryClient, e: NftUpdatedEvent) {
  // catálogo, destaques, relacionados, favoritos e detalhe
  queryClient.setQueriesData<unknown>({ queryKey: qk.nfts.all }, (data: unknown) => {
    if (!data) return data
    if (Array.isArray(data)) return (data as NftSummary[]).map((n) => patchNft(n, e))
    if (typeof data === 'object' && 'items' in data) return { ...(data as NftPage), items: (data as NftPage).items.map((n) => patchNft(n, e)) }
    if (typeof data === 'object' && 'editions' in data) return patchNft(data as NftDetail, e)
    return data
  })
  const userId = sessionStore.current?.user.id
  if (userId) queryClient.setQueryData<NftSummary[]>(qk.private.favorites(userId), (list) => list?.map((n) => patchNft(n, e)))

  // carrinho: se o NFT está nele, avisa e pede a nova cotação ao REST (a API é a referência — K5/RT6)
  const owner = userId ?? sessionStore.guestCartId
  const cart = queryClient.getQueryData<Cart>(qk.cart(owner))
  const item = cart?.items.find((i) => i.nftId === e.resourceId)
  if (item) {
    const edition = e.data.editions.find((ed) => ed.id === item.editionId)
    const priceChanged = item.nft.priceEth !== e.data.priceEth
    const message = priceChanged
      ? `O preço de ${item.nft.name} mudou para ${formatEth(e.data.priceEth)}.`
      : edition && edition.available < item.quantity
        ? `${item.nft.name} (${item.editionLabel}) agora tem ${edition.available} disponível(is).`
        : null
    if (message) toast.warning(message, { description: 'O resumo do carrinho foi atualizado.', id: `nft-${e.resourceId}` })
    void queryClient.invalidateQueries({ queryKey: qk.cart(owner) })
    if (userId) void queryClient.invalidateQueries({ queryKey: ['private', userId, 'quote'] })
  }
}

/** Liga o RealtimeClient ao cache do Query durante toda a vida da app. */
export function useRealtimeSync() {
  const queryClient = useQueryClient()
  useEffect(() => {
    realtime.connect(sessionStore.token)
    const offNft = realtime.on('nft.updated', (e) => applyNftUpdate(queryClient, e))
    const offOrder = realtime.on('order.updated', (e) => {
      const userId = sessionStore.current?.user.id
      if (!userId) return
      const key = qk.private.order(userId, e.resourceId)
      const current = queryClient.getQueryData<Order>(key)
      if (current && current.version >= e.version) return
      if (current) queryClient.setQueryData<Order>(key, { ...current, ...e.data, version: e.version })
      else void queryClient.invalidateQueries({ queryKey: key })
      if (e.data.status === 'confirmed') {
        toast.success('Pagamento confirmado! Seus NFTs estão na sua carteira.', { id: `order-${e.resourceId}` })
        void queryClient.invalidateQueries({ queryKey: qk.cart(userId) })
      }
      if (e.data.status === 'rejected') toast.error('O pagamento foi recusado. Seus itens continuam no carrinho.', { id: `order-${e.resourceId}` })
      void queryClient.invalidateQueries({ queryKey: qk.private.orders(userId) })
    })
    // após reconectar, eventos podem ter sido perdidos → reconcilia tudo que está na tela com o REST (RT4)
    const offReconnect = realtime.onReconnect(() => void queryClient.invalidateQueries({ refetchType: 'active' }))
    return () => { offNft(); offOrder(); offReconnect(); realtime.disconnect() }
  }, [queryClient])
}
