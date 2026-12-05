import { Link } from '@tanstack/react-router'
import { useFavorites } from '@/features/favorites/api'
import { ProductCard, ProductCardSkeleton } from '@/shared/components/product-card'
import { EmptyState, ErrorState } from '@/shared/components/states'
import { Button } from '@/shared/ui/button'

export function FavoritesPage() {
  const favorites = useFavorites()
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-bold">Lista de interesse</h1>
      {favorites.isError && !favorites.data ? <ErrorState error={favorites.error} onRetry={() => void favorites.refetch()} />
        : favorites.data?.length === 0 ? <EmptyState title="Nenhum favorito ainda" description="Toque no coração de um NFT para acompanhá-lo aqui." action={<Button asChild><Link to="/marketplace">Explorar o mercado</Link></Button>} />
        : (
          <ul className="grid grid-cols-2 gap-6 md:grid-cols-3">
            {favorites.data ? favorites.data.map((n) => <li key={n.id}><ProductCard nft={n} /></li>) : Array.from({ length: 3 }, (_, i) => <li key={i}><ProductCardSkeleton /></li>)}
          </ul>
        )}
    </div>
  )
}
