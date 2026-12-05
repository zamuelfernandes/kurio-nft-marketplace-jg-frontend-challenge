import { createFileRoute } from '@tanstack/react-router'
import { catalogQueries } from '@/features/catalog/api'
import { NftDetailPage } from '@/features/catalog/nft-detail-page'

export const Route = createFileRoute('/nfts/$slug')({
  loader: ({ context, params }) => void context.queryClient.prefetchQuery(catalogQueries.detail(params.slug)),
  component: NftRoute,
})

function NftRoute() {
  return <NftDetailPage slug={Route.useParams().slug} />
}
