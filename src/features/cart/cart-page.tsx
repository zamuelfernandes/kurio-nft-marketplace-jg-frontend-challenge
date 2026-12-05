import { Link } from '@tanstack/react-router'
import { AlertTriangle, ShoppingCart, Trash2 } from 'lucide-react'
import { useOpenAuth } from '@/features/auth/auth-search'
import { useSession } from '@/features/auth/session'
import { RelatedNfts } from '@/features/catalog/nft-detail-page'
import { Breadcrumb } from '@/shared/components/breadcrumb'
import { QuantityStepper } from '@/shared/components/quantity-stepper'
import { NftLineInfo, QuoteSummary } from '@/shared/components/quote-summary'
import { EmptyState, ErrorState } from '@/shared/components/states'
import type { Cart, CartItem, QuoteLine } from '@/shared/contracts'
import { formatEth } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { useCart, useRemoveCartItem, useSetCartQuantity } from './api'
import { CouponForm } from './coupon-form'

/** ViewModel do carrinho: junta itens (dados do NFT) com as linhas da cotação (preços do servidor). */
function useCartViewModel() {
  const cart = useCart()
  const setQuantity = useSetCartQuantity()
  const remove = useRemoveCartItem()
  const data = cart.data
  const lines = new Map(data?.quote.lines.map((l) => [l.itemId, l]))
  const blocking = data?.quote.issues.filter((i) => i.code === 'INSUFFICIENT_AVAILABILITY' || i.code === 'NFT_NOT_FOUND' || i.code === 'EDITION_NOT_FOUND') ?? []
  return {
    cart, data, lines, blocking,
    // quantidade em edição: a linha fica "ocupada" até o servidor responder (sem cliques concorrentes)
    busyItem: setQuantity.isPending ? setQuantity.variables.itemId : remove.isPending ? remove.variables : null,
    setQuantity: (itemId: string, quantity: number) => setQuantity.mutate({ itemId, quantity }),
    remove: (itemId: string) => remove.mutate(itemId),
  }
}
type CartVM = ReturnType<typeof useCartViewModel>

export function CartPage() {
  const vm = useCartViewModel()
  const session = useSession()
  const { data } = vm
  return (
    <div className="container-page pt-8">
      <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/marketplace' }, { label: 'Carrinho' }]} />
      <h1 className="sr-only">Carrinho</h1>
      {vm.cart.isPending ? <CartSkeleton />
        : vm.cart.isError && !data ? <div className="mt-8"><ErrorState error={vm.cart.error} onRetry={() => void vm.cart.refetch()} /></div>
        : !data?.items.length ? (
          <div className="mt-8">
            <EmptyState title="Seu carrinho está vazio" description="Explore o mercado e adicione NFTs para continuar."
              action={<Button asChild><Link to="/marketplace"><ShoppingCart className="size-4" /> Explorar o mercado</Link></Button>} />
          </div>
        ) : (
          <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_332px] lg:gap-20">
            <section aria-label="Itens do carrinho" className="min-w-0">
              {vm.blocking.length > 0 && (
                <div role="alert" className="mb-4 flex gap-3 rounded-sm border border-danger/70 px-4 py-3 text-sm">
                  <AlertTriangle aria-hidden className="size-5 shrink-0 text-danger" />
                  <ul>{vm.blocking.map((i) => <li key={`${i.code}${i.nftId}${i.editionId}`}>{i.message}</li>)}</ul>
                </div>
              )}
              <CartTable vm={vm} cart={data} />
            </section>
            <CartSummary cart={data} canCheckout={vm.blocking.length === 0} loggedIn={!!session} />
          </div>
        )}
      {data?.items[0] && <RelatedNfts slug={data.items[0].nft.slug} title="Colecionadores também viram" />}
    </div>
  )
}

function CartTable({ vm, cart }: { vm: CartVM; cart: Cart }) {
  return (
    <>
      {/* cabeçalho só no desktop; no mobile cada item vira um "card" */}
      <div className="hidden grid-cols-[1fr_120px_130px_120px_40px] border-b border-border pb-3 font-bold md:grid" aria-hidden>
        <span>NFTs</span><span>Preço</span><span>Edições</span><span>Total</span><span />
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {cart.items.map((item) => <CartRow key={item.id} item={item} line={vm.lines.get(item.id)} vm={vm} />)}
      </ul>
    </>
  )
}

function CartRow({ item, line, vm }: { item: CartItem; line?: QuoteLine; vm: CartVM }) {
  const busy = vm.busyItem === item.id
  const short = item.quantity > item.available
  const total = line ? formatEth(line.lineTotalEth) : '—'
  // mobile: card (imagem · nome/edição/total · stepper+lixeira) — desktop: linha da tabela (md:grid + md:contents)
  return (
    <li aria-busy={busy} className="flex items-center gap-3 overflow-hidden rounded-lg bg-surface pr-3 transition-opacity aria-busy:opacity-60 md:grid md:grid-cols-[1fr_120px_130px_120px_40px] md:gap-0 md:rounded-none md:pr-0">
      <Link to="/nfts/$slug" params={{ slug: item.nft.slug }} className="min-w-0 flex-1 hover:text-accent">
        <NftLineInfo image={item.nft.image.thumb} name={item.nft.name} tokenId={item.nft.tokenId} edition={item.editionLabel}>
          <p className="mt-1 font-bold text-accent md:hidden">{total}</p>
        </NftLineInfo>
      </Link>
      <p className="hidden font-bold text-accent md:block">{line ? formatEth(line.unitPriceEth) : '—'}</p>
      <div className="flex shrink-0 flex-col items-end gap-2 md:contents">
        <div className="flex flex-col items-end gap-1 md:items-start">
          <QuantityStepper label={`Quantidade de ${item.nft.name}`} value={item.quantity} max={Math.max(item.available, 1)} disabled={busy}
            onChange={(q) => vm.setQuantity(item.id, q)} />
          {short && <p className="text-2xs text-danger">Disponível: {item.available}</p>}
        </div>
        <p className="hidden font-bold text-accent md:block">{total}</p>
        <button type="button" onClick={() => vm.remove(item.id)} disabled={busy} aria-label={`Remover ${item.nft.name} do carrinho`}
          className="p-1 text-secondary hover:text-danger md:justify-self-center md:p-2">
          <Trash2 className="size-5" />
        </button>
      </div>
    </li>
  )
}

function CartSummary({ cart, canCheckout, loggedIn }: { cart: Cart; canCheckout: boolean; loggedIn: boolean }) {
  const openAuth = useOpenAuth()
  return (
    <aside aria-labelledby="summary-title" className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
      <h2 id="summary-title" className="border-b border-border pb-3 text-lg font-bold">Resumo da carteira</h2>
      <CouponForm coupon={cart.quote.coupon} />
      <QuoteSummary totals={cart.quote} />
      <div className="flex flex-col items-center gap-4">
        {canCheckout
          ? loggedIn
            ? <Button asChild size="lg" className="w-full"><Link to="/checkout">Conectar e finalizar</Link></Button>
            : <Button size="lg" className="w-full" onClick={() => openAuth('login', '/checkout')}>Entrar e finalizar</Button>
          : <Button size="lg" className="w-full" disabled>Ajuste os itens indisponíveis</Button>}
        <Link to="/marketplace" className="text-md text-accent hover:underline">Continuar explorando</Link>
      </div>
    </aside>
  )
}

function CartSkeleton() {
  return (
    <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_332px] lg:gap-20" aria-busy="true" aria-label="Carregando carrinho">
      <div className="flex flex-col gap-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[70px] rounded-none" />)}</div>
      <div className="flex flex-col gap-4"><Skeleton className="h-8" /><Skeleton className="h-10" /><Skeleton className="h-32" /><Skeleton className="h-10" /></div>
    </div>
  )
}
