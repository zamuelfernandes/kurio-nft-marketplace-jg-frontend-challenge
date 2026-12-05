import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { toast } from 'sonner'
import { request, send } from '@/shared/api/http'
import { qk } from '@/shared/api/query-keys'
import { sessionStore } from '@/shared/api/session-store'
import { User, Wallet, type PasswordChangeInput, type ProfileInput, type WalletInput, type WalletSlot } from '@/shared/contracts'
import { useSession } from '@/features/auth/session'

export const accountApi = {
  profile: (signal?: AbortSignal) => request(User, { url: '/me/profile', signal }),
  updateProfile: (input: ProfileInput) => request(User, { method: 'PATCH', url: '/me/profile', data: input }),
  setAvatar: (dataUrl: string) => request(User, { method: 'PUT', url: '/me/avatar', data: { dataUrl } }),
  removeAvatar: () => request(User, { method: 'DELETE', url: '/me/avatar' }),
  changePassword: (input: PasswordChangeInput) => send({ method: 'POST', url: '/me/password', data: input }),
  wallets: (signal?: AbortSignal) => request(z.array(Wallet), { url: '/me/wallets', signal }),
  saveWallet: (slot: WalletSlot, input: WalletInput) => request(Wallet, { method: 'PUT', url: `/me/wallets/${slot}`, data: input }),
  removeSecondary: () => send({ method: 'DELETE', url: '/me/wallets/secondary' }),
}

export function useProfile() {
  const session = useSession()
  return useQuery({ queryKey: qk.private.profile(session?.user.id ?? '-'), queryFn: ({ signal }) => accountApi.profile(signal), enabled: !!session })
}

export function useWallets() {
  const session = useSession()
  return useQuery({ queryKey: qk.private.wallets(session?.user.id ?? '-'), queryFn: ({ signal }) => accountApi.wallets(signal), enabled: !!session })
}

/** Usuário atualizado → cache do perfil + sessão (header mostra nome/avatar novos). */
function useUserMutation<V>(fn: (v: V) => Promise<User>, message: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    meta: { silent: true },
    onSuccess: (user) => {
      queryClient.setQueryData(qk.private.profile(user.id), user)
      const s = sessionStore.current
      if (s) sessionStore.set({ ...s, user }, 'update')
      toast.success(message)
    },
  })
}

export const useUpdateProfile = () => useUserMutation(accountApi.updateProfile, 'Perfil atualizado.')
export const useSetAvatar = () => useUserMutation(accountApi.setAvatar, 'Avatar atualizado.')
export const useRemoveAvatar = () => useUserMutation(() => accountApi.removeAvatar(), 'Avatar removido.')
export const useChangePassword = () => useMutation({ mutationFn: accountApi.changePassword, meta: { silent: true }, onSuccess: () => toast.success('Senha alterada.') })

export function useSaveWallet() {
  const queryClient = useQueryClient()
  const session = useSession()
  return useMutation({
    mutationFn: ({ slot, input }: { slot: WalletSlot; input: WalletInput }) => accountApi.saveWallet(slot, input),
    meta: { silent: true },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: qk.private.wallets(session!.user.id) }); toast.success('Carteira salva.') },
  })
}

export function useRemoveSecondaryWallet() {
  const queryClient = useQueryClient()
  const session = useSession()
  return useMutation({
    mutationFn: accountApi.removeSecondary,
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: qk.private.wallets(session!.user.id) }); toast.success('Carteira secundária removida.') },
  })
}
