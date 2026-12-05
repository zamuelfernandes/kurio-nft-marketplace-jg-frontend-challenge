import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Price } from '@/shared/components/price'
import { formatDate } from '@/shared/lib/format'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { catalogQueries, referenceQueries } from './api'

/** Hero com carrossel manual (sem autoplay — a11y). Os slides vêm de /nfts/featured. */
export function Hero() {
  const { data } = useQuery(catalogQueries.featured())
  const [index, setIndex] = useState(0)
  const slide = data?.[index]
  return (
    <section aria-roledescription="carrossel" aria-label="Destaques" className="relative flex flex-col-reverse items-center gap-8 overflow-hidden rounded-xl bg-[radial-gradient(120%_120%_at_0%_0%,rgba(210,138,76,0.18),transparent_60%)] p-6 md:flex-row md:justify-between md:p-10 md:pr-0 lg:min-h-[450px]">
      <div className="flex max-w-[600px] flex-col gap-6 md:gap-11">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-bold tracking-wide">Bem-vindo à Kurio</p>
          <h1 className="text-3xl leading-tight font-bold tracking-wide md:text-display md:leading-[70px]">SEJA DONO DO FUTURO<br />DA ARTE DIGITAL</h1>
          <p className="max-w-[520px] text-sm leading-6 text-secondary">Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.</p>
        </div>
        <div className="flex items-center justify-between gap-6">
          <Button asChild className="h-10 w-[140px] text-md"><Link to="/marketplace">EXPLORAR</Link></Button>
          {data && data.length > 1 && (
            <div className="flex" role="group" aria-label="Escolher destaque">
              {data.map((n, i) => (
                // área de toque 24px (WCAG 2.5.8) com o ponto de 10px do Figma no centro
                <button key={n.id} type="button" onClick={() => setIndex(i)} aria-label={`Destaque ${i + 1}: ${n.name}`} aria-current={i === index} className="flex size-6 items-center justify-center">
                  <span aria-hidden className={cn('size-2.5 rounded-full border border-primary', i === index ? 'bg-primary' : 'bg-transparent')} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="relative aspect-square w-full max-w-[450px] shrink-0">
        {slide ? (
          <Link to="/nfts/$slug" params={{ slug: slide.slug }} className="group block size-full" aria-live="polite">
            <img src={slide.image.full} srcSet={`${slide.image.card} 480w, ${slide.image.full} 960w`} sizes="(min-width: 768px) 450px, 90vw" width={960} height={960}
              alt={slide.image.alt} fetchPriority="high" className="size-full rounded-xl object-cover" />
            <span className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-md bg-ink/85 px-4 py-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="text-sm">{slide.name}</span>
              <Price amount={slide.priceEth} className="text-sm" />
            </span>
          </Link>
        ) : <Skeleton className="size-full rounded-xl" />}
      </div>
    </section>
  )
}

/** Banner "NFT em destaque / Oferta limitada" abaixo dos filtros. */
export function FeaturedBanner() {
  const { data } = useQuery(catalogQueries.featured())
  const nft = data?.[0]
  return (
    <div className="flex h-[470px] flex-col gap-4 bg-[linear-gradient(180deg,rgba(210,138,76,0.10)_0%,rgba(210,138,76,0.03)_100%)] pt-6">
      <p className="px-4 text-2xl font-bold text-accent">NFT EM DESTAQUE</p>
      <p className="text-center text-lg font-bold">OFERTA LIMITADA</p>
      {nft ? (
        <Link to="/nfts/$slug" params={{ slug: nft.slug }} className="min-h-0 flex-1" aria-label={`NFT em destaque: ${nft.name}`}>
          <img src={nft.image.card} width={480} height={480} alt={nft.image.alt} loading="lazy" className="size-full rounded-xl object-cover" />
        </Link>
      ) : <Skeleton className="flex-1 rounded-xl" />}
    </div>
  )
}

const promos = [
  { title: 'Lançamentos gênesis\nde edição limitada', text: 'Colecione edições escassas diretamente dos criadores antes da revelação pública.', image: 'ape-sunglasses', search: { tab: 'new' as const } },
  { title: 'Arte digital selecionada\ne muito mais', text: 'Explore novos artistas, coleções verificadas e obras digitais que definem a cultura.', image: 'ape-blazer', search: { tab: 'trending' as const } },
]

export function Promos() {
  return (
    <section aria-label="Promoções" className="grid gap-7 md:grid-cols-2">
      {promos.map((p) => (
        <article key={p.title} className="flex h-[250px] overflow-hidden rounded-lg bg-surface">
          <img src={`/images/nfts/${p.image}-480.webp`} width={480} height={480} alt="" loading="lazy" className="h-full w-[48%] shrink-0 rounded-[17px] object-cover" />
          <div className="flex flex-1 flex-col items-end justify-center gap-3 p-4 text-right">
            <h2 className="text-lg leading-6 font-bold whitespace-pre-line">{p.title}</h2>
            <p className="text-sm leading-6 text-secondary">{p.text}</p>
            <Button asChild size="sm" className="mt-1 gap-1 text-md"><Link to="/marketplace" search={p.search}>Explorar <ArrowRight className="!size-4" /></Link></Button>
          </div>
        </article>
      ))}
    </section>
  )
}

export function Blog() {
  const { data } = useQuery(referenceQueries.blogPosts())
  return (
    <section aria-labelledby="blog-title" className="flex flex-col gap-10">
      <header className="text-center">
        <h2 id="blog-title" className="text-2xl font-bold">Diário da Cunhagem</h2>
        <p className="mt-3 text-sm text-secondary">Histórias, guias e insights para colecionadores sobre o universo da propriedade digital.</p>
      </header>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {(data ?? Array.from({ length: 4 }, () => null)).map((post, i) => post ? (
          <article key={post.id} className="flex flex-col bg-surface">
            <img src={post.image.card} width={480} height={480} alt="" loading="lazy" className="h-[195px] w-full object-cover" />
            <div className="flex flex-col gap-2 p-4">
              <p className="text-xs text-secondary">{formatDate(post.publishedAt, 'long')} | Leitura de {post.readingMinutes} min</p>
              <h3 className="text-md font-bold">{post.title}</h3>
              <p className="text-xs leading-5 text-secondary">{post.excerpt}</p>
              <span className="text-xs text-accent" aria-label="Leitura completa indisponível na demonstração">Ler mais →</span>
            </div>
          </article>
        ) : <Skeleton key={i} className="h-[369px] rounded-none" />)}
      </div>
    </section>
  )
}
