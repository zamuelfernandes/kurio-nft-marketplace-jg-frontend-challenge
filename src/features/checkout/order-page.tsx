import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CircleX, ExternalLink, Loader2, MailCheck } from 'lucide-react'
import { useEffect } from 'react'
import { referenceQueries } from '@/features/catalog/api'
import { ApiError } from '@/shared/api/api-error'
import { NftLineInfo } from '@/shared/components/quote-summary'
import { ErrorState, NotFound } from '@/shared/components/states'
import type { Order } from '@/shared/contracts'
import { EthAmount } from '@/shared/domain/eth-amount'
import { formatDate, formatEth, shortHash } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { PENDING_ORDER_KEY, useOrder } from './api'

/**
 * Confirmação do pedido (P6): pendente → confirmado | recusado.
 * O status chega pelo socket (order.updated) e, por segurança, por polling enquanto pendente.
 * O Figma mostra um modal sobre página vazia; aqui é uma página (tem URL própria, sobrevive a refresh e pode ser compartilhada).
 */
export function OrderPage({ orderId }: { orderId: string }) {
  const order = useOrder(orderId)
  const status = order.data?.status
  useEffect(() => {
    // pedido finalizado → encerra a "tentativa" de checkout (próxima compra terá nova chave de idempotência)
    if (status && status !== 'pending' && sessionStorage.getItem(PENDING_ORDER_KEY) === orderId) {
      sessionStorage.removeItem(PENDING_ORDER_KEY)
      sessionStorage.removeItem('kurio.checkout.attempt')
    }
  }, [status, orderId])

  if (order.isError && !order.data) {
    const e = ApiError.from(order.error)
    if (e.code === 'NOT_FOUND' || e.code === 'FORBIDDEN') return <NotFound title="Pedido não encontrado" description="Este pedido não existe ou pertence a outra conta." />
    return <div className="container-page pt-12"><ErrorState error={order.error} onRetry={() => void order.refetch()} /></div>
  }
  return (
    <div className="container-page flex justify-center pt-12">
      <article aria-labelledby="order-title" aria-busy={!order.data} className="w-full max-w-[578px] border-b-[10px] border-primary bg-surface">
        {!order.data ? <OrderSkeleton /> : <Receipt order={order.data} />}
      </article>
    </div>
  )
}

function Receipt({ order }: { order: Order }) {
  const providers = useQuery(referenceQueries.walletProviders()).data
  const networks = useQuery(referenceQueries.networks()).data
  const network = networks?.find((n) => n.id === order.network)
  const provider = providers?.find((p) => p.id === order.walletProvider)?.label ?? order.walletProvider
  return (
    <>
      <header className="flex flex-col items-center gap-4 px-6 pt-6 pb-5 text-center">
        <StatusIcon status={order.status} />
        <h1 id="order-title" className="text-md font-bold text-secondary" aria-live="polite">
          {order.status === 'confirmed' ? 'Seus NFTs agora estão na sua carteira'
            : order.status === 'rejected' ? 'Pagamento recusado'
            : 'Confirmando sua transação…'}
        </h1>
      </header>
      <dl className="grid grid-cols-2 gap-y-3 border-y border-primary px-6 py-3 text-sm sm:grid-cols-4 [&>div]:px-3 sm:[&>div+div]:border-l sm:[&>div+div]:border-primary">
        <div><dt className="font-bold text-secondary">{order.txHash ? 'ID da transação' : 'Pedido'}</dt><dd className="text-secondary">{order.txHash ? shortHash(order.txHash) : order.id}</dd></div>
        <div><dt className="text-secondary">Data</dt><dd className="text-secondary">{formatDate(order.confirmedAt ?? order.createdAt)}</dd></div>
        <div><dt className="text-secondary">Total</dt><dd className="text-secondary">{formatEth(order.totalEth)}</dd></div>
        <div><dt className="font-bold text-secondary">Carteira</dt><dd className="text-secondary">{provider}</dd></div>
      </dl>
      <section className="px-6 py-6 sm:px-11">
        <h2 className="font-bold">Detalhes da transação</h2>
        <div className="mt-3 grid grid-cols-[1fr_70px_100px] border-b border-border pb-2 text-md font-bold" aria-hidden><span>NFTs</span><span className="text-center">Edições</span><span className="text-right">Subtotal</span></div>
        <ul className="flex flex-col gap-3 py-3">
          {order.lines.map((l) => (
            <li key={`${l.nftId}:${l.editionId}`} className="grid grid-cols-[1fr_70px_100px] items-center">
              <NftLineInfo image={l.image.thumb} name={l.name} tokenId={l.tokenId} />
              <span className="text-center text-sm text-secondary"><span className="sr-only">Quantidade: </span>(x {l.quantity})</span>
              <span className="text-right font-bold text-accent">{formatEth(l.lineTotalEth)}</span>
            </li>
          ))}
        </ul>
        <dl className="ml-auto flex max-w-[320px] flex-col gap-2 text-md">
          {!EthAmount.parse(order.discountEth).isZero() && <div className="flex justify-between"><dt>Desconto{order.couponCode && ` (${order.couponCode})`}</dt><dd className="text-success">(-) {formatEth(order.discountEth)}</dd></div>}
          <div className="flex justify-between"><dt>Taxa de rede</dt><dd>{formatEth(order.networkFeeEth)}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd className="text-lg text-accent">{formatEth(order.totalEth)}</dd></div>
        </dl>
        <div className="mt-4 flex flex-col items-center gap-5 border-t border-border pt-4 text-center text-sm text-secondary">
          {order.status === 'confirmed' && (
            <>
              <p>Transação confirmada na {network?.label ?? order.network}. A propriedade foi transferida para sua carteira conectada e registrada na rede.</p>
              <div className="flex flex-wrap justify-center gap-3">
                {order.explorerUrl && (
                  <Button asChild><a href={order.explorerUrl} target="_blank" rel="noreferrer">Ver no {network?.explorer.name ?? 'explorador'} <ExternalLink className="!size-4" /><span className="sr-only">(abre em nova aba)</span></a></Button>
                )}
                <Button asChild variant="subtle"><Link to="/marketplace">Continuar explorando</Link></Button>
              </div>
            </>
          )}
          {order.status === 'rejected' && (
            <>
              <p role="alert" className="text-danger">{order.rejectionReason ?? 'A transação não foi concluída.'} Nada foi cobrado e seus itens continuam no carrinho.</p>
              <Button asChild><Link to="/cart">Voltar ao carrinho</Link></Button>
            </>
          )}
          {order.status === 'pending' && <p>Aguardando a confirmação da rede {network?.label ?? order.network}. Você pode sair desta página: o status é atualizado automaticamente.</p>}
        </div>
      </section>
    </>
  )
}

function StatusIcon({ status }: { status: Order['status'] }) {
  if (status === 'confirmed') return <MailCheck aria-hidden className="size-16 text-primary" strokeWidth={1.25} />
  if (status === 'rejected') return <CircleX aria-hidden className="size-16 text-danger" strokeWidth={1.25} />
  return <Loader2 aria-hidden className="size-16 animate-spin text-primary motion-reduce:animate-none" strokeWidth={1.25} />
}

function OrderSkeleton() {
  return (
    <div className="flex flex-col items-center gap-4 p-8" aria-label="Carregando pedido">
      <Skeleton className="size-16 rounded-full" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-12 w-full" />
      {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[70px] w-full" />)}
    </div>
  )
}
