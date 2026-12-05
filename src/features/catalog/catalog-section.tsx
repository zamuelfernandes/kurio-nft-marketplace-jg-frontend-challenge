import { useQuery } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, ErrorState } from '@/shared/components/states'
import { Pagination } from '@/shared/components/pagination'
import { ProductCard, ProductCardSkeleton } from '@/shared/components/product-card'
import { CatalogSort, type CatalogTab } from '@/shared/contracts'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogTrigger, SheetContent } from '@/shared/ui/dialog'
import { catalogQueries } from './api'
import { CatalogFilters } from './filters'
import { hasFilters, SORT_LABELS, withFilter, type CatalogSearch } from './search'

type Props = { search: CatalogSearch; onSearch: (next: CatalogSearch) => void; aside?: React.ReactNode }

/** Vitrine do catálogo: filtros + abas + ordenação + grid + paginação. Todo estado vive na URL. */
const TAB_OPTIONS: [CatalogTab | 'all', string][] = [['all', 'Todos os NFTs'], ['new', 'Novos lançamentos'], ['trending', 'Em alta']]

export function CatalogSection({ search, onSearch, aside }: Props) {
  const query = useQuery(catalogQueries.list(search))
  const [filtersOpen, setFiltersOpen] = useState(false)
  const change = (patch: Partial<CatalogSearch>) => onSearch(withFilter(search, patch))
  const data = query.data
  const filters = <CatalogFilters search={search} facets={data?.facets} onChange={change} />

  return (
    <section id="catalogo" aria-labelledby="catalog-title" className="flex scroll-mt-6 gap-12">
      <h2 id="catalog-title" className="sr-only">Catálogo de NFTs</h2>
      <aside className="hidden w-[310px] shrink-0 flex-col gap-6 lg:flex" aria-label="Filtros">
        {filters}
        {aside}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* visual de abas, semântica de filtro (botões com aria-pressed): o conteúdo é a mesma grade filtrada */}
          <div role="group" aria-label="Seleção do catálogo" className="flex gap-5 overflow-x-auto">
            {TAB_OPTIONS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={(search.tab ?? 'all') === value} onClick={() => change({ tab: value === 'all' ? undefined : value })}
                className="shrink-0 border-b-2 border-transparent pb-1 text-base font-medium whitespace-nowrap text-foreground transition-colors hover:text-accent aria-pressed:border-primary aria-pressed:text-accent">
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
              <DialogTrigger asChild>
                <Button variant="primary" size="icon" className="lg:hidden" aria-label="Abrir filtros"><SlidersHorizontal /></Button>
              </DialogTrigger>
              <SheetContent title="Filtros">{filters}</SheetContent>
            </Dialog>
            <label className="flex items-center gap-2 text-base">
              <span className="whitespace-nowrap">Ordenar por:</span>
              <select value={search.sort ?? 'recent'} onChange={(e) => onSearch({ ...search, sort: CatalogSort.parse(e.target.value), page: undefined })}
                className="cursor-pointer rounded-sm bg-transparent py-1 text-base text-foreground focus-visible:outline-2 focus-visible:outline-accent">
                {Object.entries(SORT_LABELS).map(([v, l]) => <option key={v} value={v} className="bg-surface">{l}</option>)}
              </select>
            </label>
          </div>
        </div>

        {search.q && (
          <p className="text-sm text-secondary">
            Resultados para <strong className="text-foreground">“{search.q}”</strong>{' '}
            <button type="button" className="text-accent underline" onClick={() => change({ q: undefined })}>limpar busca</button>
          </p>
        )}
        <p className="sr-only" aria-live="polite">{data && !query.isFetching ? `${data.total} NFTs encontrados. Página ${data.page} de ${data.totalPages}.` : ''}</p>

        {query.isPending ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-8 md:gap-y-16" aria-busy="true" aria-label="Carregando NFTs">
            {Array.from({ length: 9 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} title="Não foi possível carregar o catálogo" />
        ) : data!.items.length === 0 ? (
          <EmptyState title="Nenhum NFT encontrado" description="Tente outros filtros ou termos de busca."
            action={hasFilters(search) && <Button variant="outline" onClick={() => onSearch({})}>Limpar filtros</Button>} />
        ) : (
          <>
            <div className={cn('grid grid-cols-2 gap-x-4 gap-y-10 transition-opacity md:grid-cols-3 md:gap-x-8 md:gap-y-16', query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
              {data!.items.map((nft, i) => <ProductCard key={nft.id} nft={nft} priority={i < 3} />)}
            </div>
            <div className="flex justify-end">
              <Pagination page={data!.page} totalPages={data!.totalPages} onPage={(page) => { onSearch({ ...search, page: page === 1 ? undefined : page }); document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }) }} />
            </div>
          </>
        )}
      </div>
    </section>
  )
}
