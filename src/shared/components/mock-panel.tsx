import { FlaskConical, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { MockControl } from '@/mocks/browser'
import type { ScenarioName } from '@/mocks/scenarios'
import { cn } from '@/shared/lib/cn'

const control = () => (window as unknown as { __kurio?: MockControl }).__kurio

/**
 * Painel de cenários (só com VITE_ENABLE_MOCKS): liga falhas, latência e eventos do "servidor" para demonstrar
 * os estados da UI sem backend. Carregado sob demanda (lazy) — não entra no bundle principal.
 */
export default function MockPanel() {
  const mocks = control()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<ScenarioName[]>(() => mocks?.scenarios.list() ?? [])
  if (!mocks) return null

  const toggle = (name: ScenarioName) => {
    const next = active.includes(name) ? active.filter((n) => n !== name) : [...active, name]
    mocks.setScenarios(next)
    setActive(next)
  }
  const nftFromUrl = () => location.pathname.match(/^\/nfts\/([^/]+)/)?.[1]
  const actions: { label: string; run: () => void }[] = [
    { label: 'Derrubar socket (reconexão)', run: () => mocks.realtime.dropAll() },
    { label: 'Reenviar último evento (duplicata)', run: () => mocks.realtime.replayLast() },
    {
      label: 'Subir preço do NFT aberto +0.10',
      run: () => {
        const slug = nftFromUrl(); const nft = slug ? mocks.db.findNft(slug) : null
        if (!nft) return void toast.info('Abra a página de um NFT primeiro.')
        const [int = '0', dec = ''] = nft.priceEth.split('.')
        const cents = Number(int) * 100 + Number(dec.padEnd(2, '0').slice(0, 2)) + 10
        mocks.updateNft(nft.id, { priceEth: `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}` })
      },
    },
    {
      label: 'Esgotar NFT aberto',
      run: () => { const slug = nftFromUrl(); if (!slug) return void toast.info('Abra a página de um NFT primeiro.'); mocks.updateNft(slug, { available: 0 }) },
    },
    { label: 'Expirar sessão agora', run: () => { const t = localStorage.getItem('kurio.session'); if (t) mocks.db.expireSession(JSON.parse(t).token); toast.info('Sessão expirada no servidor. A próxima chamada privada pedirá login.') } },
    { label: 'Restaurar dados iniciais', run: () => mocks.reset() },
  ]

  return (
    <div className="fixed right-4 bottom-20 z-40 md:bottom-4">
      {open ? (
        <div role="dialog" aria-label="Cenários de teste" className="flex max-h-[70dvh] w-72 flex-col gap-3 overflow-y-auto rounded-md border border-border bg-ink-soft p-4 text-xs shadow-2xl">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Cenários (mock)</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fechar painel"><X className="size-4" /></button>
          </div>
          <ul className="flex flex-col gap-1">
            {Object.entries(mocks.catalog).map(([name, description]) => (
              <li key={name}>
                <label className="flex cursor-pointer items-start gap-2">
                  <input type="checkbox" checked={active.includes(name as ScenarioName)} onChange={() => toggle(name as ScenarioName)} className="mt-0.5 accent-[var(--color-primary)]" />
                  <span><strong>{name}</strong> <span className="text-muted">{String(description)}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 border-t border-border pt-3">
            {actions.map((a) => <button key={a.label} type="button" onClick={a.run} className="rounded-sm border border-border px-2 py-1.5 text-left hover:border-primary">{a.label}</button>)}
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-label="Abrir painel de cenários de teste"
          className={cn('flex size-11 items-center justify-center rounded-full border border-border bg-ink-soft shadow-lg hover:border-primary', active.length > 0 && 'border-primary text-accent')}>
          <FlaskConical className="size-5" />
        </button>
      )}
    </div>
  )
}
