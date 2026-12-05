import { queryOptions, keepPreviousData } from '@tanstack/react-query'
import { z } from 'zod'
import { request } from '@/shared/api/http'
import { qk } from '@/shared/api/query-keys'
import { BlogPost, Category, Network, NftDetail, NftPage, NftSummary, WalletProvider, type CatalogQuery } from '@/shared/contracts'

/** Serializa os filtros como a API espera (listas separadas por vírgula). */
function toParams(q: CatalogQuery) {
  return {
    q: q.q || undefined, category: q.category?.join(',') || undefined, network: q.network?.join(',') || undefined,
    priceMin: q.priceMin, priceMax: q.priceMax, tab: q.tab, sort: q.sort, page: q.page, pageSize: 9,
  }
}

export const catalogApi = {
  list: (q: CatalogQuery, signal?: AbortSignal) => request(NftPage, { url: '/nfts', params: toParams(q), signal }),
  featured: (signal?: AbortSignal) => request(z.array(NftSummary), { url: '/nfts/featured', signal }),
  detail: (slug: string, signal?: AbortSignal) => request(NftDetail, { url: `/nfts/${encodeURIComponent(slug)}`, signal }),
  related: (slug: string, signal?: AbortSignal) => request(z.array(NftSummary), { url: `/nfts/${encodeURIComponent(slug)}/related`, signal }),
}

/** queryOptions = "receita" reutilizável (componentes, loaders de rota e prefetch usam a mesma). */
export const catalogQueries = {
  list: (q: CatalogQuery) => queryOptions({
    queryKey: qk.nfts.list(q),
    // signal: o Query cancela a requisição quando a chave muda (filtro novo) → resposta obsoleta descartada (C3/I7)
    queryFn: ({ signal }) => catalogApi.list(q, signal),
    placeholderData: keepPreviousData,
  }),
  featured: () => queryOptions({ queryKey: qk.nfts.featured(), queryFn: ({ signal }) => catalogApi.featured(signal), staleTime: 60_000 }),
  detail: (slug: string) => queryOptions({ queryKey: qk.nfts.detail(slug), queryFn: ({ signal }) => catalogApi.detail(slug, signal), staleTime: 60_000 }),
  related: (slug: string) => queryOptions({ queryKey: qk.nfts.related(slug), queryFn: ({ signal }) => catalogApi.related(slug, signal), staleTime: 60_000 }),
}

export const referenceQueries = {
  categories: () => queryOptions({ queryKey: qk.reference('categories'), queryFn: ({ signal }) => request(z.array(Category), { url: '/categories', signal }), staleTime: Infinity }),
  networks: () => queryOptions({ queryKey: qk.reference('networks'), queryFn: ({ signal }) => request(z.array(Network), { url: '/networks', signal }), staleTime: Infinity }),
  walletProviders: () => queryOptions({ queryKey: qk.reference('wallet-providers'), queryFn: ({ signal }) => request(z.array(WalletProvider), { url: '/wallet-providers', signal }), staleTime: Infinity }),
  blogPosts: () => queryOptions({ queryKey: qk.reference('blog-posts'), queryFn: ({ signal }) => request(z.array(BlogPost), { url: '/blog-posts', signal }), staleTime: Infinity }),
}
