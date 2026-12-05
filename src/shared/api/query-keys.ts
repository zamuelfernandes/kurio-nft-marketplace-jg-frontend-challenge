import type { CatalogQuery, NetworkId } from '@/shared/contracts'

/**
 * Chaves do cache em um lugar só. Dados privados SEMPRE incluem o userId (isolamento por usuário — I8/E4),
 * e o logout limpa tudo sob ['private'].
 */
export const qk = {
  reference: (name: 'categories' | 'networks' | 'wallet-providers' | 'blog-posts') => ['reference', name] as const,
  nfts: {
    all: ['nfts'] as const,
    list: (q: CatalogQuery) => ['nfts', 'list', q] as const,
    featured: () => ['nfts', 'featured'] as const,
    detail: (slug: string) => ['nfts', 'detail', slug] as const,
    related: (slug: string) => ['nfts', 'related', slug] as const,
  },
  cart: (owner: string) => ['cart', owner] as const,
  private: {
    all: ['private'] as const,
    profile: (userId: string) => ['private', userId, 'profile'] as const,
    wallets: (userId: string) => ['private', userId, 'wallets'] as const,
    favorites: (userId: string) => ['private', userId, 'favorites'] as const,
    quote: (userId: string, network: NetworkId) => ['private', userId, 'quote', network] as const,
    orders: (userId: string) => ['private', userId, 'orders'] as const,
    order: (userId: string, orderId: string) => ['private', userId, 'order', orderId] as const,
  },
}
