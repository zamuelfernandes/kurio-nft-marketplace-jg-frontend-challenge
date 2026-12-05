import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Heart, Mail, Search } from 'lucide-react'
import { Linkedin, Twitter } from '@/shared/components/brand-icons'
import { useState } from 'react'
import { useOpenAuth } from '@/features/auth/auth-search'
import { useSession } from '@/features/auth/session'
import { useAddToCart } from '@/features/cart/api'
import { useIsFavorite, useToggleFavorite } from '@/features/favorites/api'
import { ApiError } from '@/shared/api/api-error'
import { Breadcrumb } from '@/shared/components/breadcrumb'
import { Price } from '@/shared/components/price'
import { ProductCard, ProductCardSkeleton } from '@/shared/components/product-card'
import { QuantityStepper } from '@/shared/components/quantity-stepper'
import { Rating } from '@/shared/components/rating'
import { ErrorState, NotFound } from '@/shared/components/states'
import type { Edition, NftDetail } from '@/shared/contracts'
import { cn } from '@/shared/lib/cn'
import { shortHash } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/shared/ui/dialog'
import { Skeleton } from '@/shared/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { catalogQueries } from './api'

/** ViewModel do detalhe (≈ ChangeNotifier): seleção de edição/quantidade e ações. */
function useNftDetailViewModel(nft: NftDetail) {
  const navigate = useNavigate()
  const openAuth = useOpenAuth()
  const session = useSession()
  const firstAvailable = nft.editions.find((e) => e.available > 0) ?? null
  const [editionId, setEditionId] = useState(firstAvailable?.id ?? null)
  const [requested, setQuantity] = useState(1)
  const edition = nft.editions.find((e) => e.id === editionId) ?? null
  const max = edition?.available ?? 0
  // disponibilidade pode cair em tempo real (nft.updated) → a quantidade efetiva é derivada, nunca acima do limite
  const quantity = Math.min(requested, Math.max(max, 1))

  const add = useAddToCart()
  const favorite = useIsFavorite(nft.id)
  const toggle = useToggleFavorite()
  return {
    edition, quantity, max, isFavorite: favorite, isAdding: add.isPending,
    selectEdition: (e: Edition) => { setEditionId(e.id); setQuantity(1) },
    setQuantity,
    buy: () => edition && add.mutate({ nftId: nft.id, editionId: edition.id, quantity }, { onSuccess: () => void navigate({ to: '/cart' }) }),
    toggleFavorite: () => {
      if (!session) return openAuth('login') // login por cima do detalhe; depois é só favoritar
      toggle.mutate({ nft, favorite: !favorite })
    },
  }
}

function EditionPicker({ editions, value, onChange }: { editions: Edition[]; value: string | null; onChange: (e: Edition) => void }) {
  return (
    <div role="radiogroup" aria-label="Edição" className="flex flex-wrap gap-2">
      {editions.map((e) => {
        const soldOut = e.available === 0
        const active = e.id === value
        return (
          <button key={e.id} type="button" role="radio" aria-checked={active} disabled={soldOut} onClick={() => onChange(e)}
            className={cn('min-w-11 rounded-full border px-3 py-1 text-sm transition-colors', active ? 'border-primary font-medium text-accent' : 'border-border text-secondary hover:border-primary', soldOut && 'cursor-not-allowed line-through opacity-50')}>
            {e.label}
            {soldOut && <span className="sr-only"> (esgotada)</span>}
          </button>
        )
      })}
    </div>
  )
}

function Gallery({ nft }: { nft: NftDetail }) {
  const [current, setCurrent] = useState(0)
  const image = nft.gallery[current] ?? nft.image
  return (
    <div className="flex flex-col-reverse gap-4 self-start sm:flex-row sm:gap-7">
      <div className="flex gap-3 sm:flex-col sm:gap-4" role="group" aria-label="Miniaturas">
        {nft.gallery.map((img, i) => (
          <button key={i} type="button" onClick={() => setCurrent(i)} aria-label={`Ver imagem ${i + 1}`} aria-current={i === current}
            className={cn('size-16 overflow-hidden rounded-md border-2 sm:size-[100px]', i === current ? 'border-primary' : 'border-transparent')}>
            <img src={img.thumb} width={160} height={160} alt="" className="size-full object-cover" />
          </button>
        ))}
      </div>
      {/* card com a altura da coluna de miniaturas (4×100 + 3×16 px) e a foto centralizada */}
      <div className="relative flex flex-1 items-center justify-center bg-surface p-5 sm:h-[448px]">
        <img src={image.full} srcSet={`${image.card} 480w, ${image.full} 960w`} sizes="(min-width: 1024px) 404px, 90vw" width={960} height={960} alt={image.alt} fetchPriority="high" className="aspect-square w-full max-w-full rounded-[15px] object-cover sm:h-full sm:w-auto" />
        <Dialog>
          <DialogTrigger className="absolute top-5 right-5 flex size-8 items-center justify-center rounded-full bg-ink/90 text-foreground hover:text-accent" aria-label="Ampliar imagem"><Search className="size-5" /></DialogTrigger>
          <DialogContent title={nft.name} hideTitle className="max-w-3xl border-b-0 p-3 sm:p-3">
            <img src={image.full} width={960} height={960} alt={image.alt} className="w-full rounded-md" />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

function NftDetailView({ nft }: { nft: NftDetail }) {
  const vm = useNftDetailViewModel(nft)
  const shareUrl = encodeURIComponent(location.href)
  return (
    <>
      <section className="grid gap-8 lg:grid-cols-[572px_1fr] lg:gap-8">
        <Gallery nft={nft} />
        <div className="flex flex-col gap-4">
          <div className="border-b border-border pb-3">
            <h1 className="text-2xl font-bold">{nft.name}</h1>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <Price amount={nft.priceEth} compareAt={nft.compareAtPriceEth} className="text-xl" />
              <Rating value={nft.rating} count={nft.reviewsCount} />
            </div>
          </div>
          <div>
            <h2 className="font-bold">Sobre este NFT:</h2>
            <p className="mt-2 text-sm leading-6 text-secondary">{nft.summary}</p>
          </div>
          <div className="flex flex-col gap-2">
            <h2 id="edition-label" className="font-bold">Edição:</h2>
            <EditionPicker editions={nft.editions} value={vm.edition?.id ?? null} onChange={vm.selectEdition} />
            {vm.edition && <p className="text-xs text-secondary" aria-live="polite">{vm.edition.supply === null ? `Edição aberta · até ${vm.max} por pedido` : `${vm.edition.available} de ${vm.edition.supply} disponíveis`}</p>}
          </div>
          {vm.edition ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <QuantityStepper value={vm.quantity} max={vm.max} onChange={vm.setQuantity} label="Quantidade" size="lg" />
              <div className="flex gap-2">
                <Button onClick={vm.buy} loading={vm.isAdding} disabled={vm.max === 0} className="w-[130px]">COMPRAR</Button>
                <Button variant="outline" onClick={vm.toggleFavorite} aria-pressed={vm.isFavorite} className="w-[130px]">
                  <Heart fill={vm.isFavorite ? 'currentColor' : 'none'} />{vm.isFavorite ? 'Favorito' : 'Favoritar'}
                </Button>
              </div>
            </div>
          ) : <p role="status" className="rounded-md border border-coral px-4 py-3 text-sm text-coral">Todas as edições deste NFT estão esgotadas.</p>}
          <dl className="flex flex-col gap-2 text-md text-secondary">
            <div><dt className="inline">ID do token: </dt><dd className="inline">#{nft.tokenId}</dd></div>
            <div><dt className="inline">Coleção: </dt><dd className="inline">{nft.collection.name}</dd></div>
            <div><dt className="inline">Atributos: </dt><dd className="inline">{nft.attributes.join(', ')}</dd></div>
          </dl>
          <div className="flex items-center gap-3 text-md font-bold">
            Compartilhar este NFT:
            <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`} target="_blank" rel="noreferrer" aria-label="Compartilhar no LinkedIn"><Linkedin className="size-5" /></a>
            <a href={`mailto:?subject=${encodeURIComponent(nft.name)}&body=${shareUrl}`} aria-label="Compartilhar por e-mail"><Mail className="size-5" /></a>
            <a href={`https://twitter.com/intent/tweet?url=${shareUrl}`} target="_blank" rel="noreferrer" aria-label="Compartilhar no X"><Twitter className="size-5" /></a>
          </div>
        </div>
      </section>

      <Tabs defaultValue="details" className="mt-16">
        <TabsList className="gap-8 border-b border-border" aria-label="Informações do NFT">
          <TabsTrigger value="details" className="text-lg">Detalhes do NFT</TabsTrigger>
          <TabsTrigger value="reviews" className="text-lg">Avaliações de colecionadores ({nft.reviewsCount})</TabsTrigger>
        </TabsList>
        <TabsContent value="details" className="mt-4 flex flex-col gap-4 text-sm leading-6 text-secondary">
          <p className="whitespace-pre-line">{nft.description}</p>
          <div><h3 className="font-bold text-foreground">Rede:</h3><p>{nft.mintedOn}</p></div>
          <div><h3 className="font-bold text-foreground">Contrato:</h3><p>{shortHash(nft.contract.address)} • Contrato inteligente {nft.contract.standard} {nft.contract.verified ? 'verificado' : ''}.</p></div>
          <div><h3 className="font-bold text-foreground">Direitos autorais:</h3><p>Direitos autorais do criador ({nft.creator.name}): {nft.royaltyPct}% nas vendas secundárias, pagos automaticamente pelos mercados compatíveis.</p></div>
        </TabsContent>
        <TabsContent value="reviews" className="mt-4 text-sm text-secondary">
          <p>Nota média <strong className="text-foreground">{nft.rating.toLocaleString()}</strong> de 5 em {nft.reviewsCount} avaliações. A leitura das avaliações individuais não faz parte desta demonstração.</p>
        </TabsContent>
      </Tabs>
    </>
  )
}

export function RelatedNfts({ slug, title }: { slug: string; title: string }) {
  const { data } = useQuery(catalogQueries.related(slug))
  return (
    <section aria-labelledby="related-title" className="mt-24">
      <h2 id="related-title" className="border-b border-border pb-3 text-lg font-bold text-accent">{title}</h2>
      <div className="mt-8 grid snap-x auto-cols-[minmax(180px,1fr)] grid-flow-col gap-6 overflow-x-auto pb-4">
        {data ? data.map((n) => <div key={n.id} className="snap-start"><ProductCard nft={n} /></div>) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    </section>
  )
}

function DetailSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[572px_1fr]" aria-busy="true" aria-label="Carregando NFT">
      <div className="flex gap-7"><div className="hidden flex-col gap-4 sm:flex">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="size-[100px]" />)}</div><Skeleton className="aspect-square flex-1" /></div>
      <div className="flex flex-col gap-4"><Skeleton className="h-9 w-2/3" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-24" /><Skeleton className="h-8 w-1/2" /><Skeleton className="h-12" /><Skeleton className="h-20" /></div>
    </div>
  )
}

export function NftDetailPage({ slug }: { slug: string }) {
  const query = useQuery(catalogQueries.detail(slug))
  if (query.isError && ApiError.from(query.error).code === 'NOT_FOUND') {
    return <NotFound title="NFT não encontrado" description="Este NFT não existe ou foi removido do mercado." />
  }
  return (
    <div className="container-page flex flex-col gap-4 pt-8">
      <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/marketplace' }, ...(query.data ? [{ label: query.data.name }] : [])]} />
      {query.isPending ? <DetailSkeleton /> : query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : <NftDetailView nft={query.data} />}
      <RelatedNfts slug={slug} title="Mais desta coleção" />
      <p className="sr-only"><Link to="/marketplace">Voltar ao mercado</Link></p>
    </div>
  )
}
