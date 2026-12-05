import { createFileRoute } from '@tanstack/react-router'
import { catalogQueries } from '@/features/catalog/api'
import { CatalogSection } from '@/features/catalog/catalog-section'
import { Blog, FeaturedBanner, Hero, Promos } from '@/features/catalog/home-sections'
import { CatalogSearch } from '@/features/catalog/search'
import { SearchForm } from '@/shared/components/header'

export const Route = createFileRoute('/')({
  validateSearch: CatalogSearch,
  loaderDeps: ({ search }) => search,
  // pré-carrega a 1ª página/destaques em paralelo com o código da rota
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(catalogQueries.list(deps))
    void context.queryClient.prefetchQuery(catalogQueries.featured())
  },
  component: HomePage,
})

function HomePage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <div className="container-page flex flex-col gap-16 pt-8 md:gap-24">
      <SearchForm className="md:hidden" />
      <Hero />
      <CatalogSection search={search} onSearch={(next) => void navigate({ search: next, resetScroll: false })} aside={<FeaturedBanner />} />
      <Promos />
      <Blog />
    </div>
  )
}
