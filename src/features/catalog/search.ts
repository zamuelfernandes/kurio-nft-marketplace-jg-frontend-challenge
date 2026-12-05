import { z } from 'zod'
import { CatalogSort, CatalogTab, EthString, NetworkId } from '@/shared/contracts'

/**
 * Estado do catálogo na URL (C1): validado e tipado pelo Router.
 * `.catch(undefined)` = parâmetro inválido digitado na URL é ignorado em vez de quebrar a página.
 */
export const CatalogSearch = z.object({
  q: z.string().optional().catch(undefined),
  category: z.array(z.string()).optional().catch(undefined),
  network: z.array(NetworkId).optional().catch(undefined),
  priceMin: EthString.optional().catch(undefined),
  priceMax: EthString.optional().catch(undefined),
  tab: CatalogTab.optional().catch(undefined),
  sort: CatalogSort.optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
})
export type CatalogSearch = z.infer<typeof CatalogSearch>

/** Mudou qualquer filtro → volta para a página 1 (C2). */
export const withFilter = (prev: CatalogSearch, patch: Partial<CatalogSearch>): CatalogSearch => ({ ...prev, ...patch, page: undefined })

export const SORT_LABELS: Record<z.infer<typeof CatalogSort>, string> = {
  recent: 'Listados recentemente',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
  popular: 'Mais populares',
}

export const hasFilters = (s: CatalogSearch) => !!(s.q || s.category?.length || s.network?.length || s.priceMin || s.priceMax || (s.tab && s.tab !== 'all'))
