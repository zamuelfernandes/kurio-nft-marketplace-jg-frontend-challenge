import { createFileRoute } from '@tanstack/react-router'
import { catalogQueries } from '@/features/catalog/api'
import { CatalogSection } from '@/features/catalog/catalog-section'
import { CatalogSearch } from '@/features/catalog/search'
import { Breadcrumb } from '@/shared/components/breadcrumb'
import { SearchForm } from '@/shared/components/header'

/** "Mercado" (decisão B1): o mesmo catálogo da home, sem o hero e as seções editoriais. */
export const Route = createFileRoute('/marketplace')({
  validateSearch: CatalogSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => void context.queryClient.prefetchQuery(catalogQueries.list(deps)),
  component: MarketplacePage,
})

function MarketplacePage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <div className="container-page flex flex-col gap-8 pt-8">
      <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Mercado' }]} />
      <h1 className="text-2xl font-bold">Mercado</h1>
      <SearchForm className="md:max-w-md" />
      <CatalogSection search={search} onSearch={(next) => void navigate({ search: next, resetScroll: false })} />
    </div>
  )
}
