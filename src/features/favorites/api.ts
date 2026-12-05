import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { toast } from 'sonner'
import { request, send } from '@/shared/api/http'
import { qk } from '@/shared/api/query-keys'
import { NftSummary } from '@/shared/contracts'
import { useSession } from '@/features/auth/session'

const favoritesQuery = (userId: string) =>
  queryOptions({ queryKey: qk.private.favorites(userId), queryFn: ({ signal }) => request(z.array(NftSummary), { url: '/me/favorites', signal }) })

export function useFavorites() {
  const session = useSession()
  return useQuery({ ...favoritesQuery(session?.user.id ?? '-'), enabled: !!session })
}

export function useIsFavorite(nftId: string) {
  const { data } = useFavorites()
  return data?.some((n) => n.id === nftId) ?? false
}

/**
 * Favoritar com ATUALIZAÇÃO OTIMISTA e rollback (I11):
 * onMutate altera o cache na hora → onError restaura o snapshot → onSettled reconcilia com o servidor.
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient()
  const session = useSession()
  const key = qk.private.favorites(session?.user.id ?? '-')
  return useMutation({
    mutationFn: ({ nft, favorite }: { nft: NftSummary; favorite: boolean }) =>
      send({ method: favorite ? 'PUT' : 'DELETE', url: `/me/favorites/${encodeURIComponent(nft.id)}` }),
    meta: { silent: true },
    onMutate: async ({ nft, favorite }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<NftSummary[]>(key)
      queryClient.setQueryData<NftSummary[]>(key, (list = []) => (favorite ? [...list.filter((n) => n.id !== nft.id), nft] : list.filter((n) => n.id !== nft.id)))
      return { previous }
    },
    onError: (error, { favorite }, ctx) => {
      queryClient.setQueryData(key, ctx?.previous)
      toast.error(favorite ? 'Não foi possível favoritar. Tente novamente.' : 'Não foi possível remover dos favoritos.', { description: error.message })
    },
    onSuccess: (_d, { favorite, nft }) => toast.success(favorite ? `${nft.name} adicionado aos favoritos.` : `${nft.name} removido dos favoritos.`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}
