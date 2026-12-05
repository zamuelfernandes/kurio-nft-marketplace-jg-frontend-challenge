import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useSession } from '@/features/auth/session'
import { referenceQueries } from '@/features/catalog/api'
import { ErrorState } from '@/shared/components/states'
import { WalletInput, type Wallet, type WalletSlot } from '@/shared/contracts'
import { applyApiErrors } from '@/shared/lib/form'
import { Button } from '@/shared/ui/button'
import { Field } from '@/shared/ui/field'
import { Input, NativeSelect } from '@/shared/ui/input'
import { Skeleton } from '@/shared/ui/skeleton'
import { useRemoveSecondaryWallet, useSaveWallet, useWallets } from './api'

const EMPTY: WalletInput = { displayName: '', alias: '', profileName: '', network: 'ethereum', provider: 'metamask', address: '', secondaryAddressOrEns: '', referralCode: '', email: '', ensName: '' }
const toInput = ({ id: _id, slot: _slot, ...input }: Wallet): WalletInput => input

/** Carteiras (principal + secundária). As mesmas ficam disponíveis no pagamento para receber os NFTs. */
export function WalletsPage() {
  const wallets = useWallets()
  const session = useSession()
  const [addingSecondary, setAddingSecondary] = useState(false)
  const remove = useRemoveSecondaryWallet()
  if (wallets.isError) return <ErrorState error={wallets.error} onRetry={() => void wallets.refetch()} />
  if (!wallets.data) return <div className="grid gap-6 md:grid-cols-2" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>

  const primary = wallets.data.find((w) => w.slot === 'primary')
  const secondary = wallets.data.find((w) => w.slot === 'secondary')
  const base = primary ? toInput(primary) : { ...EMPTY, email: session?.user.email ?? '', displayName: session?.user.displayName ?? '' }
  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="wallet-primary" className="flex flex-col gap-6">
        <header>
          <h1 id="wallet-primary" className="text-lg font-bold">Carteira principal</h1>
          <p className="text-sm text-secondary">Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.</p>
        </header>
        <WalletForm key={primary?.id ?? 'new-primary'} slot="primary" defaults={base} />
      </section>

      <section aria-labelledby="wallet-secondary" className="flex flex-col gap-6">
        <header className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 id="wallet-secondary" className="text-lg font-bold">Carteira secundária</h2>
            {!secondary && !addingSecondary && <p className="text-sm text-secondary">Você ainda não adicionou uma carteira secundária.</p>}
          </div>
          {secondary
            ? <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate()}>Remover</Button>
            : !addingSecondary && <Button variant="link" disabled={!primary} onClick={() => setAddingSecondary(true)} title={primary ? undefined : 'Cadastre a principal primeiro'}>Adicionar</Button>}
        </header>
        {(secondary || addingSecondary) && (
          <WalletForm key={secondary?.id ?? 'new-secondary'} slot="secondary"
            // nova secundária parte dos dados da principal ("Igual à carteira principal"), exceto endereço e apelido
            defaults={secondary ? toInput(secondary) : { ...base, alias: '', address: '', secondaryAddressOrEns: '' }}
            onCancel={secondary ? undefined : () => setAddingSecondary(false)} onSaved={() => setAddingSecondary(false)} />
        )}
      </section>
    </div>
  )
}

function WalletForm({ slot, defaults, onCancel, onSaved }: { slot: WalletSlot; defaults: WalletInput; onCancel?: () => void; onSaved?: () => void }) {
  const save = useSaveWallet()
  const providers = useQuery(referenceQueries.walletProviders()).data ?? []
  const networks = useQuery(referenceQueries.networks()).data ?? []
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<WalletInput>({ resolver: zodResolver(WalletInput), defaultValues: defaults })
  const network = useWatch({ control: form.control, name: 'network' })
  const submit = form.handleSubmit((input) => {
    setFormError(null)
    save.mutate({ slot, input }, {
      onSuccess: () => { form.reset(input); onSaved?.() },
      onError: (e) => setFormError(applyApiErrors(e, form.setError, Object.keys(EMPTY) as (keyof WalletInput)[])),
    })
  })
  const { errors, isDirty } = form.formState
  return (
    <form onSubmit={submit} noValidate className="grid gap-x-7 gap-y-6 md:grid-cols-2">
      {formError && <p role="alert" className="rounded-sm border border-danger px-3 py-2 text-sm text-danger md:col-span-2">{formError}</p>}
      <Field label="Nome de exibição" required error={errors.displayName?.message}><Input {...form.register('displayName')} /></Field>
      <Field label="Apelido da carteira" required error={errors.alias?.message}><Input {...form.register('alias')} /></Field>
      <Field label="Rede" required error={errors.network?.message}>
        <NativeSelect {...form.register('network')}>{networks.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</NativeSelect>
      </Field>
      <Field label="Nome do perfil" required error={errors.profileName?.message}><Input {...form.register('profileName')} /></Field>
      <Field label="Endereço da carteira" required error={errors.address?.message}><Input placeholder="Endereço 0x da carteira" spellCheck={false} autoComplete="off" {...form.register('address')} /></Field>
      <Field label="ENS ou carteira secundária (opcional)" error={errors.secondaryAddressOrEns?.message}><Input placeholder="0x… ou nome.eth" spellCheck={false} {...form.register('secondaryAddressOrEns')} /></Field>
      <Field label="Tipo de carteira" required error={errors.provider?.message}>
        <NativeSelect {...form.register('provider')}>
          {providers.map((p) => <option key={p.id} value={p.id} disabled={!p.networks.includes(network)}>{p.label}{!p.networks.includes(network) ? ' (rede não suportada)' : ''}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Código de indicação" required error={errors.referralCode?.message}><Input {...form.register('referralCode')} /></Field>
      <Field label="E-mail" required error={errors.email?.message}><Input type="email" autoComplete="email" {...form.register('email')} /></Field>
      <Field label="Nome ENS" error={errors.ensName?.message}><Input placeholder="seunome.eth" {...form.register('ensName')} /></Field>
      <div className="flex gap-3 md:col-span-2">
        <Button type="submit" loading={save.isPending} disabled={!isDirty && slot === 'primary' && !!defaults.address}>Salvar carteira</Button>
        {onCancel && <Button type="button" variant="subtle" onClick={onCancel}>Cancelar</Button>}
      </div>
    </form>
  )
}
