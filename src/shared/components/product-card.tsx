import { Link } from '@tanstack/react-router'
import { Eye, Heart, ShoppingCart } from 'lucide-react'
import { useSession } from '@/features/auth/session'
import { useAddToCart } from '@/features/cart/api'
import { useIsFavorite, useToggleFavorite } from '@/features/favorites/api'
import type { NftSummary } from '@/shared/contracts'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'
import { Price } from './price'

/**
 * Card de produto. Ações de hover do Figma (carrinho, favoritar, ver) — também alcançáveis por teclado (focus-within).
 * "Adicionar ao carrinho" rápido usa a 1ª edição disponível; escolhas finas ficam no detalhe.
 */
export function ProductCard({ nft, priority }: { nft: NftSummary; priority?: boolean }) {
  const session = useSession()
  const favorite = useIsFavorite(nft.id)
  const toggle = useToggleFavorite()
  const add = useAddToCart()
  const action = 'flex size-9 items-center justify-center rounded-sm bg-ink/90 text-foreground hover:text-accent disabled:opacity-50'
  return (
    <article className="group relative flex flex-col gap-3">
      <div className="relative aspect-[258/236] overflow-hidden bg-surface p-[6%]">
        <img
          src={nft.image.card}
          srcSet={`${nft.image.thumb} 160w, ${nft.image.card} 480w`}
          sizes="(min-width: 1024px) 260px, 45vw"
          width={480}
          height={480}
          alt={nft.image.alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          className="size-full rounded-[15px] object-cover"
        />
        {nft.badges.includes('rare') && <span className="absolute top-0 left-0 bg-primary px-3 py-1 text-sm font-medium text-ink">RARO</span>}
        {!nft.isAvailable && <span className="absolute top-0 right-0 bg-ink/90 px-3 py-1 text-xs font-bold text-coral">ESGOTADO</span>}
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <button type="button" className={action} aria-label={`Adicionar ${nft.name} ao carrinho`} disabled={!nft.isAvailable || add.isPending}
            onClick={() => add.mutate({ nftId: nft.id, editionId: nft.isAvailable ? 'open' : '1-1', quantity: 1 })}>
            <ShoppingCart className="size-5" />
          </button>
          {session && (
            <button type="button" className={cn(action, favorite && 'text-accent')} aria-pressed={favorite} aria-label={favorite ? `Remover ${nft.name} dos favoritos` : `Favoritar ${nft.name}`}
              onClick={() => toggle.mutate({ nft, favorite: !favorite })}>
              <Heart className="size-5" fill={favorite ? 'currentColor' : 'none'} />
            </button>
          )}
          <Link to="/nfts/$slug" params={{ slug: nft.slug }} className={action} aria-label={`Ver detalhes de ${nft.name}`} tabIndex={-1}><Eye className="size-5" /></Link>
        </div>
      </div>
      <div>
        <h3 className="text-base"><Link to="/nfts/$slug" params={{ slug: nft.slug }} className="after:absolute after:inset-0 after:content-[''] hover:text-accent">{nft.name}</Link></h3>
        <Price amount={nft.priceEth} compareAt={nft.compareAtPriceEth} className="mt-1 text-md" />
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton className="aspect-[258/236] rounded-none" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  )
}
