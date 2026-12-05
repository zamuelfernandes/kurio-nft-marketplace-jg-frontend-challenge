import { zodResolver } from '@hookform/resolvers/zod'
import { ImageIcon } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { PasswordInput } from '@/features/auth/auth-forms'
import { ErrorState } from '@/shared/components/states'
import { PasswordChangeInput, ProfileInput, type User } from '@/shared/contracts'
import { applyApiErrors } from '@/shared/lib/form'
import { Button } from '@/shared/ui/button'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Skeleton } from '@/shared/ui/skeleton'
import { useChangePassword, useProfile, useRemoveAvatar, useSetAvatar, useUpdateProfile } from './api'

export function ProfilePage() {
  const profile = useProfile()
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />
  if (!profile.data) return <div className="grid gap-6 md:grid-cols-2" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
  return (
    <div className="flex flex-col gap-12">
      <ProfileForm user={profile.data} />
      <PasswordForm />
    </div>
  )
}

function FormError({ message }: { message: string | null }) {
  return message ? <p role="alert" className="rounded-sm border border-danger px-3 py-2 text-sm text-danger md:col-span-2">{message}</p> : null
}

function ProfileForm({ user }: { user: User }) {
  const update = useUpdateProfile()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<ProfileInput>({
    resolver: zodResolver(ProfileInput),
    defaultValues: { displayName: user.displayName, username: user.username, email: user.email, ensName: user.ensName ?? '', walletAlias: user.walletAlias },
  })
  const submit = form.handleSubmit((values) => {
    setFormError(null)
    update.mutate(values, {
      onSuccess: (u) => form.reset({ displayName: u.displayName, username: u.username, email: u.email, ensName: u.ensName ?? '', walletAlias: u.walletAlias }),
      onError: (e) => setFormError(applyApiErrors(e, form.setError, ['displayName', 'username', 'email', 'ensName', 'walletAlias'])),
    })
  })
  const { errors, isDirty } = form.formState
  return (
    <form onSubmit={submit} noValidate className="grid gap-x-7 gap-y-6 md:grid-cols-2" aria-labelledby="profile-title">
      <h1 id="profile-title" className="text-lg font-bold md:col-span-2">Perfil do colecionador</h1>
      <FormError message={formError} />
      <Field label="Nome de exibição" required error={errors.displayName?.message}><Input autoComplete="name" {...form.register('displayName')} /></Field>
      <Field label="Nome de usuário" required error={errors.username?.message}><Input autoComplete="username" {...form.register('username')} /></Field>
      <Field label="E-mail" required error={errors.email?.message}><Input type="email" autoComplete="email" {...form.register('email')} /></Field>
      <Field label="Nome ENS" error={errors.ensName?.message} hint="Ex.: seunome.eth (opcional)"><Input placeholder="seunome.eth" {...form.register('ensName')} /></Field>
      <Field label="Apelido da carteira" required error={errors.walletAlias?.message}><Input {...form.register('walletAlias')} /></Field>
      <AvatarField user={user} />
      <div className="md:col-span-2"><Button type="submit" loading={update.isPending} disabled={!isDirty}>Salvar perfil</Button></div>
    </form>
  )
}

const MAX_AVATAR_BYTES = 1024 * 1024

/** Avatar: lido localmente como data URL (sem upload real — fora do escopo), validado por tipo e tamanho. */
function AvatarField({ user }: { user: User }) {
  const setAvatar = useSetAvatar()
  const removeAvatar = useRemoveAvatar()
  const input = useRef<HTMLInputElement>(null)
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return void toast.error('Escolha um arquivo de imagem.')
    if (file.size > MAX_AVATAR_BYTES) return void toast.error('A imagem deve ter no máximo 1 MB.')
    const reader = new FileReader()
    reader.onload = () => setAvatar.mutate(String(reader.result))
    reader.readAsDataURL(file)
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="text-base">Avatar</span>
      <div className="flex items-center gap-6">
        {user.avatarUrl
          ? <img src={user.avatarUrl} alt="Seu avatar" width={50} height={50} className="size-[50px] rounded-full object-cover" />
          : <span className="flex size-[50px] items-center justify-center rounded-full border border-border bg-surface text-accent"><ImageIcon aria-hidden className="size-5" /><span className="sr-only">Sem avatar</span></span>}
        <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} />
        <Button type="button" size="md" loading={setAvatar.isPending} onClick={() => input.current?.click()}>Alterar</Button>
        {user.avatarUrl && <Button type="button" variant="ghost" loading={removeAvatar.isPending} onClick={() => removeAvatar.mutate()}>Remover</Button>}
      </div>
    </div>
  )
}

function PasswordForm() {
  const change = useChangePassword()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<PasswordChangeInput>({ resolver: zodResolver(PasswordChangeInput), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } })
  const submit = form.handleSubmit((values) => {
    setFormError(null)
    change.mutate(values, {
      onSuccess: () => form.reset(),
      onError: (e) => setFormError(applyApiErrors(e, form.setError, ['currentPassword', 'newPassword', 'confirmPassword'])),
    })
  })
  const { errors } = form.formState
  return (
    <form onSubmit={submit} noValidate className="flex max-w-[417px] flex-col gap-6" aria-labelledby="password-title">
      <h2 id="password-title" className="text-lg font-bold">Alterar senha</h2>
      <FormError message={formError} />
      <Field label="Senha atual" error={errors.currentPassword?.message}><PasswordInput autoComplete="current-password" {...form.register('currentPassword')} /></Field>
      <Field label="Nova senha" error={errors.newPassword?.message} hint="Mínimo de 8 caracteres, com letras e números."><PasswordInput autoComplete="new-password" {...form.register('newPassword')} /></Field>
      <Field label="Confirmar nova senha" error={errors.confirmPassword?.message}><PasswordInput autoComplete="new-password" {...form.register('confirmPassword')} /></Field>
      <div><Button type="submit" loading={change.isPending}>Alterar senha</Button></div>
    </form>
  )
}
