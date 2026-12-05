import { setupWorker } from 'msw/browser'
import { MockDatabase } from './db/mock-database'
import { createHandlers } from './handlers'
import { SCENARIOS, ScenarioController, type ScenarioName } from './scenarios'
import { createRealtimeServer } from './socket'

/**
 * Liga o backend simulado no navegador (dev, build de demonstração e Playwright).
 * Expõe window.__kurio para o painel de cenários e para os testes controlarem o estado.
 */
export async function startMocks() {
  const db = new MockDatabase()
  const scenarios = new ScenarioController()
  if (new URLSearchParams(location.search).has('reset')) db.reset()
  const realtime = createRealtimeServer(db, import.meta.env.VITE_SOCKET_URL)
  const worker = setupWorker(...createHandlers({ db, scenarios }), realtime.handler)
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true, serviceWorker: { url: '/mockServiceWorker.js' } })

  const control = {
    db, scenarios, realtime,
    catalog: SCENARIOS,
    setScenarios: (names: ScenarioName[]) => scenarios.set(names),
    /** Restaura as fixtures e recarrega a página. */
    reset: () => { db.reset(); localStorage.removeItem('kurio.session'); localStorage.removeItem('kurio.guestCartId'); location.reload() },
    /** Atualização de NFT pelo "servidor" (dispara nft.updated pelo socket). */
    updateNft: (idOrSlug: string, patch: { priceEth?: string; available?: number; editionId?: string }, opts?: { silent?: boolean }) => {
      const nft = db.findNft(idOrSlug)
      if (!nft) return
      const editions = patch.available === undefined ? undefined
        : nft.editions.map((e) => (!patch.editionId || e.id === patch.editionId ? { ...e, available: patch.available! } : e))
      db.updateNft(nft.id, { ...(patch.priceEth && { priceEth: patch.priceEth }), ...(editions && { editions }) }, opts)
    },
  }
  ;(window as unknown as { __kurio: typeof control }).__kurio = control
  return control
}

export type MockControl = Awaited<ReturnType<typeof startMocks>>
