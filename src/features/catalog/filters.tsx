import { useState } from 'react'
import { EthAmount } from '@/shared/domain/eth-amount'
import type { NftPage } from '@/shared/contracts'
import { cn } from '@/shared/lib/cn'
import { formatEth } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { RangeSlider } from '@/shared/ui/slider'
import { Skeleton } from '@/shared/ui/skeleton'
import type { CatalogSearch } from './search'

type Props = { search: CatalogSearch; facets: NftPage['facets'] | undefined; onChange: (patch: Partial<CatalogSearch>) => void }

const toggle = <T,>(list: T[] | undefined, value: T) => {
  const next = list?.includes(value) ? list.filter((v) => v !== value) : [...(list ?? []), value]
  return next.length ? next : undefined
}

// slider trabalha em centésimos de ETH (inteiros); a URL guarda strings decimais exatas
const toCents = (eth: string) => Number(EthAmount.parse(eth).units / 10n ** 16n)
const fromCents = (cents: number) => (cents / 100).toFixed(2)

function FacetList({ title, options, selected, onToggle }: { title: string; options: { id: string; label: string; count: number }[]; selected: string[] | undefined; onToggle: (id: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-3 text-lg font-bold">{title}</legend>
      {options.map((o) => {
        const on = selected?.includes(o.id) ?? false
        return (
          <button key={o.id} type="button" role="checkbox" aria-checked={on} onClick={() => onToggle(o.id)}
            className={cn('flex items-center justify-between rounded-sm px-3 py-2 text-left text-base transition-colors hover:bg-surface-raised', on ? 'bg-surface-raised font-bold text-accent' : 'text-secondary')}>
            <span className="flex items-center gap-2">
              <span aria-hidden className={cn('size-2 rounded-full border border-primary', on && 'bg-primary')} />
              {o.label}
            </span>
            <span aria-label={`${o.count} itens`}>({o.count})</span>
          </button>
        )
      })}
    </fieldset>
  )
}

export function CatalogFilters({ search, facets, onChange }: Props) {
  const bounds = facets ? [toCents(facets.price.minEth), toCents(facets.price.maxEth)] as const : null
  // a faixa aplicada vem da URL; enquanto o usuário arrasta, vale o rascunho local (descartado ao aplicar)
  const [draft, setRange] = useState<[number, number] | null>(null)
  const range = draft ?? (bounds && [search.priceMin ? toCents(search.priceMin) : bounds[0], search.priceMax ? toCents(search.priceMax) : bounds[1]] as [number, number])

  if (!facets || !bounds || !range) {
    return <div className="flex flex-col gap-4 bg-surface p-5" aria-hidden>{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-7" />)}</div>
  }
  const applyPrice = () => { setRange(null); onChange({ priceMin: range[0] > bounds[0] ? fromCents(range[0]) : undefined, priceMax: range[1] < bounds[1] ? fromCents(range[1]) : undefined }) }
  return (
    <div className="flex flex-col gap-10 bg-surface p-5">
      <FacetList title="Coleções" options={facets.categories} selected={search.category} onToggle={(id) => onChange({ category: toggle(search.category, id) })} />
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-bold">Faixa de preço</legend>
        <RangeSlider min={bounds[0]} max={bounds[1]} step={1} minStepsBetweenThumbs={1} value={range} onValueChange={(v) => setRange([v[0]!, v[1]!])} thumbLabels={['Preço mínimo', 'Preço máximo']} />
        <p className="px-3 text-sm" aria-live="polite">Preço: {formatEth(fromCents(range[0]), { suffix: false })} - {formatEth(fromCents(range[1]))}</p>
        <Button size="sm" className="w-fit text-md" onClick={applyPrice}>Aplicar</Button>
      </fieldset>
      <FacetList title="Rede" options={facets.networks} selected={search.network} onToggle={(id) => onChange({ network: toggle(search.network, id as never) })} />
    </div>
  )
}
