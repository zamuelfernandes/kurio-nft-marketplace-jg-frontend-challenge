import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertTriangle, Wallet as WalletIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useProfile, useWallets } from '@/features/account/api'
import { useSession } from '@/features/auth/session'
import { referenceQueries } from '@/features/catalog/api'
import { ApiError } from '@/shared/api/api-error'
import { qk } from '@/shared/api/query-keys'
import { Breadcrumb } from '@/shared/components/breadcrumb'
import { NftLineInfo, QuoteSummary } from '@/shared/components/quote-summary'
import { EmptyState, ErrorState } from '@/shared/components/states'
import { CheckoutInput, Quote, type NetworkId, type User, type Wallet } from '@/shared/contracts'
import { cn } from '@/shared/lib/cn'
import { applyApiErrors } from '@/shared/lib/form'
import { formatEth, shortHash } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { RadioGroup, RadioItem } from '@/shared/ui/checkbox'
import { Dialog, DialogContent } from '@/shared/ui/dialog'
import { Field } from '@/shared/ui/field'
import { Input, Textarea } from '@/shared/ui/input'
import { Skeleton } from '@/shared/ui/skeleton'
import { checkoutApi, PENDING_ORDER_KEY, useCheckoutQuote, useCreateOrder } from './api'

/**
 * Pagamento (P1–P8). Carrega perfil + carteiras e só então monta o formulário com os valores pré-preenchidos
 * (evita o formulário "piscar" vazio e sobrescrever o que o usuário digitou quando os dados chegam).
 */
export function CheckoutPage() {
  const profile = useProfile()
  const wallets = useWallets()
  const failed = profile.error ?? wallets.error
  return (
    <div className="container-page pt-8">
      <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Carrinho', to: '/cart' }, { label: 'Pagamento' }]} />
      <h1 className="sr-only">Pagamento</h1>
      <PendingOrderBanner />
      <div className="mt-8">
        {failed ? <ErrorState error={failed} onRetry={() => { void profile.refetch(); void wallets.refetch() }} />
          : !profile.data || !wallets.data ? <CheckoutSkeleton />
          : !wallets.data.length ? (
            <EmptyState title="Cadastre uma carteira para continuar"
              description="Os NFTs comprados são enviados para uma carteira sua. Cadastre a carteira principal e volte para finalizar."
              action={<Button asChild><Link to="/account/wallets"><WalletIcon className="size-4" /> Cadastrar carteira</Link></Button>} />
          ) : <CheckoutForm user={profile.data} wallets={wallets.data} />}
      </div>
    </div>
  )
}

/** Fallback estável (mesma referência a cada render) enquanto os dados de referência carregam. */
const NONE: never[] = []

type Step = 'idle' | 'connecting' | 'submitting'

/** ViewModel do pagamento: cotação da rede escolhida, conexão simulada da carteira e criação idempotente do pedido. */
function useCheckoutViewModel(network: NetworkId) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = useSession()
  const quote = useCheckoutQuote(network)
  const createOrder = useCreateOrder()
  const [step, setStep] = useState<Step>('idle')
  const [connectError, setConnectError] = useState<string | null>(null)
  /** Cotação nova devolvida pelo servidor (QUOTE_CHANGED / indisponível) aguardando reconfirmação do usuário. */
  const [changed, setChanged] = useState<{ previous: Quote; next: Quote; reason: 'price' | 'availability'; message: string } | null>(null)

  async function submit(checkout: CheckoutInput, quoteToConfirm: Quote, onFieldErrors: (e: unknown) => void) {
    setConnectError(null)
    setStep('connecting')
    try {
      await checkoutApi.connectWallet(checkout.walletId) // P2: "abrir a carteira" e autorizar
    } catch (e) {
      setStep('idle')
      setConnectError(ApiError.from(e).message)
      return
    }
    setStep('submitting')
    createOrder.mutate({ quoteVersion: quoteToConfirm.quoteVersion, checkout }, {
      onSuccess: (order) => void navigate({ to: '/orders/$orderId', params: { orderId: order.id } }),
      onError: (e) => {
        const error = ApiError.from(e)
        const next = Quote.safeParse(error.details.quote)
        if ((error.code === 'QUOTE_CHANGED' || error.code === 'INSUFFICIENT_AVAILABILITY') && next.success) {
          // o servidor manda a cotação atual junto do erro → mostramos a diferença e pedimos nova confirmação (P5)
          queryClient.setQueryData(qk.private.quote(session!.user.id, network), next.data)
          void queryClient.invalidateQueries({ queryKey: qk.cart(session!.user.id) })
          setChanged({ previous: quoteToConfirm, next: next.data, reason: error.code === 'QUOTE_CHANGED' ? 'price' : 'availability', message: error.message })
        } else onFieldErrors(e)
      },
      onSettled: () => setStep('idle'),
    })
  }

  return { quote, step, connectError, changed, dismissChanged: () => setChanged(null), submit, busy: step !== 'idle' }
}

function CheckoutForm({ user, wallets }: { user: User; wallets: Wallet[] }) {
  const primary = wallets.find((w) => w.slot === 'primary') ?? wallets[0]!
  const form = useForm<CheckoutInput>({
    resolver: zodResolver(CheckoutInput),
    defaultValues: { displayName: user.displayName, username: user.username, email: user.email, walletId: primary.id, network: primary.network, provider: primary.provider, note: '' },
  })
  const walletId = useWatch({ control: form.control, name: 'walletId' })
  const wallet = wallets.find((w) => w.id === walletId) ?? primary
  const vm = useCheckoutViewModel(wallet.network)
  const providers = useQuery(referenceQueries.walletProviders()).data ?? NONE
  const networks = useQuery(referenceQueries.networks()).data ?? NONE
  const networkLabel = networks.find((n) => n.id === wallet.network)?.label ?? wallet.network
  const [formError, setFormError] = useState<string | null>(null)

  // a rede vem da carteira escolhida; o provedor volta ao da carteira se o atual não suportar a rede
  useEffect(() => {
    form.setValue('network', wallet.network)
    const current = providers.find((p) => p.id === form.getValues('provider'))
    if (current && !current.networks.includes(wallet.network)) form.setValue('provider', wallet.provider)
  }, [wallet, providers, form])

  const quote = vm.quote.data
  const blocking = quote?.issues.filter((i) => i.code === 'INSUFFICIENT_AVAILABILITY' || i.code === 'NFT_NOT_FOUND' || i.code === 'EDITION_NOT_FOUND') ?? []
  const onSubmit = (confirmQuote?: Quote) => form.handleSubmit((values) => {
    const q = confirmQuote ?? quote
    if (!q) return
    setFormError(null)
    void vm.submit(values, q, (e) => setFormError(applyApiErrors(e, form.setError, ['displayName', 'username', 'email', 'walletId', 'note'])))
  })
  const { errors } = form.formState

  if (vm.quote.isError && !quote) return <ErrorState error={vm.quote.error} onRetry={() => void vm.quote.refetch()} />
  if (quote && !quote.lines.length) {
    return <EmptyState title="Seu carrinho está vazio" description="Adicione NFTs ao carrinho para finalizar uma compra." action={<Button asChild><Link to="/marketplace">Explorar o mercado</Link></Button>} />
  }

  return (
    <form onSubmit={onSubmit()} noValidate className="grid gap-10 lg:grid-cols-[1fr_405px] lg:gap-8">
      <div className="flex flex-col gap-8">
        <fieldset className="grid gap-5 md:grid-cols-2" disabled={vm.busy}>
          <legend className="mb-5 text-lg font-bold">Perfil do colecionador</legend>
          <Field label="Nome de exibição" required error={errors.displayName?.message}><Input autoComplete="name" {...form.register('displayName')} /></Field>
          <Field label="Nome de usuário" required error={errors.username?.message}><Input autoComplete="username" {...form.register('username')} /></Field>
          <Field label="E-mail" required error={errors.email?.message} className="md:col-span-2"><Input type="email" autoComplete="email" {...form.register('email')} /></Field>
        </fieldset>

        <fieldset disabled={vm.busy} className="flex flex-col gap-4">
          <legend className="mb-1 flex w-full items-baseline justify-between text-lg font-bold">
            Carteira de recebimento
          </legend>
          <p className="text-sm text-secondary">Os NFTs serão enviados para a carteira escolhida. <Link to="/account/wallets" className="text-accent hover:underline">Gerenciar carteiras</Link></p>
          <Controller control={form.control} name="walletId" render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={field.onChange} aria-label="Carteira de recebimento" className="grid gap-3 md:grid-cols-2">
              {wallets.map((w) => (
                <label key={w.id} className={cn('flex cursor-pointer items-start gap-3 rounded-sm border p-4', field.value === w.id ? 'border-primary bg-primary/5' : 'border-border hover:border-border-soft')}>
                  <RadioItem value={w.id} className="mt-1" />
                  <span className="min-w-0 text-sm">
                    <span className="block font-bold">{w.alias} <span className="font-normal text-muted">· {w.slot === 'primary' ? 'principal' : 'secundária'}</span></span>
                    <span className="block truncate text-secondary" title={w.address}>{shortHash(w.address, 8, 6)}</span>
                    <span className="block text-muted">{networks.find((n) => n.id === w.network)?.label ?? w.network}{w.ensName && ` · ${w.ensName}`}</span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          )} />
          {errors.walletId && <p role="alert" className="text-xs text-danger">{errors.walletId.message}</p>}
        </fieldset>

        <Field label="Observação do colecionador (opcional)" error={errors.note?.message} className="max-w-[350px]">
          <Textarea maxLength={280} rows={6} disabled={vm.busy} {...form.register('note')} />
        </Field>
      </div>

      <aside aria-labelledby="order-title" className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
        <h2 id="order-title" className="text-lg font-bold">Seus NFTs</h2>
        {!quote ? <div className="flex flex-col gap-3" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[70px] rounded-none" />)}</div> : (
          <>
            <ul className="flex flex-col gap-3" aria-label="Itens do pedido">
              {quote.lines.map((l) => (
                <li key={l.itemId} className="flex items-center justify-between gap-3 bg-surface pr-3">
                  <NftLineInfo image={l.image.thumb} name={l.name} tokenId={l.tokenId} size="sm" />
                  <span className="shrink-0 text-sm text-secondary">(x {l.quantity})</span>
                  <span className="shrink-0 font-bold text-accent">{formatEth(l.lineTotalEth)}</span>
                </li>
              ))}
            </ul>
            {blocking.length > 0 && (
              <div role="alert" className="flex gap-3 rounded-sm border border-danger/70 px-4 py-3 text-sm">
                <AlertTriangle aria-hidden className="size-5 shrink-0 text-danger" />
                <div><ul>{blocking.map((i) => <li key={`${i.code}${i.nftId}${i.editionId}`}>{i.message}</li>)}</ul><Link to="/cart" className="text-accent underline">Ajustar no carrinho</Link></div>
              </div>
            )}
            {!quote.coupon && <p className="text-center text-sm">Tem um código promocional? <Link to="/cart" className="text-accent hover:underline">Aplique no carrinho</Link></p>}
            <QuoteSummary totals={quote} discountLabel={quote.coupon ? `Desconto (${quote.coupon.code})` : undefined}>
              <p className="text-right text-xs text-muted">Rede: {networkLabel}</p>
            </QuoteSummary>
          </>
        )}

        <fieldset disabled={vm.busy} className="flex flex-col gap-3">
          <legend className="mb-3 w-full text-center text-md font-bold">Carteira e rede</legend>
          <Controller control={form.control} name="provider" render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={field.onChange} aria-label="Aplicativo da carteira" className="flex flex-col gap-3">
              {providers.map((p) => {
                const supported = p.networks.includes(wallet.network)
                return (
                  <label key={p.id} className={cn('flex h-12 items-center gap-4 rounded-sm border px-4 text-md', field.value === p.id ? 'border-foreground' : 'border-border', supported ? 'cursor-pointer' : 'cursor-not-allowed opacity-50')}>
                    <RadioItem value={p.id} disabled={!supported} />
                    <span>{p.label}</span>
                    {!supported && <span className="ml-auto text-xs text-muted">não suporta {networkLabel}</span>}
                  </label>
                )
              })}
            </RadioGroup>
          )} />
        </fieldset>

        {(formError || vm.connectError) && <p role="alert" className="rounded-sm border border-danger px-3 py-2 text-sm text-danger">{vm.connectError ?? formError}</p>}
        <Button type="submit" size="lg" loading={vm.busy} disabled={!quote || blocking.length > 0 || vm.quote.isFetching && !vm.busy}>
          {vm.step === 'connecting' ? 'Conectando carteira…' : vm.step === 'submitting' ? 'Enviando pedido…' : 'Confirmar compra'}
        </Button>
        <p className="text-center text-2xs text-muted">Demonstração: nenhuma transação real é feita.</p>
      </aside>

      <QuoteChangedDialog state={vm.changed} onClose={vm.dismissChanged} onConfirm={(q) => { vm.dismissChanged(); void onSubmit(q)() }} />
    </form>
  )
}

/** P5: valores mudaram entre a revisão e o envio → nunca cobra o valor novo sem o usuário ver e confirmar. */
function QuoteChangedDialog({ state, onClose, onConfirm }: { state: ReturnType<typeof useCheckoutViewModel>['changed']; onClose: () => void; onConfirm: (q: Quote) => void }) {
  const blocked = state?.next.issues.some((i) => i.code === 'INSUFFICIENT_AVAILABILITY' || i.code === 'NFT_NOT_FOUND')
  return (
    <Dialog open={!!state} onOpenChange={(open) => !open && onClose()}>
      {state && (
        <DialogContent title={state.reason === 'price' ? 'Os valores do pedido mudaram' : 'Disponibilidade alterada'} description={state.message}>
          <dl className="mt-6 flex flex-col gap-2 text-md">
            <div className="flex justify-between"><dt>Total anterior</dt><dd className="text-muted line-through">{formatEth(state.previous.totalEth)}</dd></div>
            <div className="flex justify-between font-bold"><dt>Novo total</dt><dd className="text-accent" data-testid="new-total">{formatEth(state.next.totalEth)}</dd></div>
          </dl>
          {state.next.issues.length > 0 && <ul className="mt-4 list-disc pl-5 text-sm text-secondary">{state.next.issues.map((i) => <li key={`${i.code}${i.nftId}${i.editionId}`}>{i.message}</li>)}</ul>}
          <div className="mt-8 flex flex-col gap-3">
            {blocked
              ? <Button asChild><Link to="/cart">Revisar carrinho</Link></Button>
              : <Button onClick={() => onConfirm(state.next)}>Confirmar com {formatEth(state.next.totalEth)}</Button>}
            <Button variant="subtle" onClick={onClose}>Voltar e revisar</Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}

/** Recuperação (P7/R3): recarregou a página durante a compra → mostra o pedido em andamento em vez de permitir outro. */
function PendingOrderBanner() {
  const [orderId] = useState(() => sessionStorage.getItem(PENDING_ORDER_KEY))
  if (!orderId) return null
  return (
    <div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-primary px-4 py-3 text-sm">
      <span>Você tem um pedido recente em processamento.</span>
      <Link to="/orders/$orderId" params={{ orderId }} className="font-bold text-accent hover:underline">Ver status do pedido</Link>
    </div>
  )
}

function CheckoutSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_405px] lg:gap-8" aria-busy="true" aria-label="Carregando pagamento">
      <div className="grid gap-5 md:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
      <div className="flex flex-col gap-3"><Skeleton className="h-8 w-1/2" />{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[70px]" />)}<Skeleton className="h-32" /></div>
    </div>
  )
}
