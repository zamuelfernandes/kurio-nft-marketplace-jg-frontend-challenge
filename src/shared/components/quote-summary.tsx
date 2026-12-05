import type { ReactNode } from 'react'
import { EthAmount } from '@/shared/domain/eth-amount'
import { cn } from '@/shared/lib/cn'
import { formatEth } from '@/shared/lib/format'

type Totals = { subtotalEth: string; discountEth: string; networkFeeEth: string; totalEth: string }

/**
 * Bloco Subtotal / Desconto / Taxa de rede / Total — o MESMO componente no carrinho, no pagamento e no recibo.
 * Só exibe valores calculados pelo servidor (nenhuma conta de dinheiro na UI).
 */
export function QuoteSummary({ totals, discountLabel = 'Desconto do lançamento', className, children }: { totals: Totals; discountLabel?: string; className?: string; children?: ReactNode }) {
  const discount = EthAmount.parse(totals.discountEth)
  return (
    <dl className={cn('flex flex-col gap-3 text-md', className)}>
      <Row label="Subtotal" value={formatEth(totals.subtotalEth)} />
      <Row label={discountLabel} value={`(-) ${formatEth(totals.discountEth, { suffix: !discount.isZero() })}`} valueClass={discount.isZero() ? 'text-sm' : 'text-success'} />
      <div>
        <Row label="Taxa de rede" value={formatEth(totals.networkFeeEth)} />
        <p className="mt-1 text-right text-2xs text-accent">Taxa estimada</p>
      </div>
      {children}
      <div className="flex items-center justify-between border-t border-border pt-4">
        <dt className="font-bold">Total</dt>
        <dd className="text-lg font-bold text-accent" data-testid="quote-total">{formatEth(totals.totalEth)}</dd>
      </div>
    </dl>
  )
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt>{label}</dt>
      <dd className={cn('tabular-nums', valueClass)}>{value}</dd>
    </div>
  )
}

/** Miniatura + nome + ID do token (linha de NFT usada em carrinho, pagamento e recibo). */
export function NftLineInfo({ image, name, tokenId, edition, size = 'md', children }: { image: string; name: string; tokenId: string; edition?: string; size?: 'sm' | 'md'; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-4">
      <img src={image} width={160} height={160} alt="" loading="lazy" className={cn('shrink-0 rounded-sm object-cover', size === 'md' ? 'size-[70px]' : 'size-14')} />
      <div className="min-w-0">
        <p className="truncate font-bold">{name}</p>
        <p className="truncate text-sm text-secondary">ID do token: #{tokenId}{edition && <span className="text-muted"> · {edition}</span>}</p>
        {children}
      </div>
    </div>
  )
}
