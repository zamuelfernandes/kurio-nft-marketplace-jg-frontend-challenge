import { expect, type Page } from '@playwright/test'

export { expect }
export const PASSWORD = 'Kurio#2026'
export const USERS = { nova: 'nova@kurio.test', theo: 'theo@kurio.test', lia: 'lia@kurio.test', curta: 'curta@kurio.test' } as const

/** Mesma API do window.__kurio (src/mocks/browser.ts), tipada de forma mínima para os testes. */
type Kurio = {
  setScenarios: (names: string[]) => void
  updateNft: (id: string, patch: { priceEth?: string; available?: number; editionId?: string }, opts?: { silent?: boolean }) => void
  realtime: { dropAll: () => void; replayLast: () => void; emitStale: (nftId: string) => void; connectionCount: number }
}
declare global { interface Window { __kurio: Kurio } }

/** Abre uma rota com cenários do mock ("fast" = sem latência, padrão dos testes). */
export async function open(page: Page, path: string, scenarios: string[] = ['fast']) {
  const [pathname, hash] = path.split('#')
  const url = new URL(pathname!, 'http://x')
  url.searchParams.set('scenario', scenarios.length ? scenarios.join(',') : 'none')
  await page.goto(`${url.pathname}${url.search}${hash ? `#${hash}` : ''}`)
  await page.waitForFunction(() => '__kurio' in window)
  await page.locator('#conteudo').waitFor({ state: 'attached' }) // app montada
}

/** Login direto pela API (atalho para testes que não testam o login em si). */
export async function login(page: Page, email: string = USERS.nova, path?: string) {
  if (!(await page.evaluate(() => '__kurio' in window).catch(() => false))) await open(page, '/')
  await page.evaluate(async ([email, password]) => {
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
    if (!r.ok) throw new Error(`login falhou: ${r.status}`)
    localStorage.setItem('kurio.session', JSON.stringify(await r.json()))
  }, [email, PASSWORD] as const)
  if (path) await page.goto(path)
}

/** Adiciona itens ao carrinho pela API, com a sessão atual (ou como visitante). */
export async function addToCart(page: Page, items: { nftId: string; editionId?: string; quantity?: number }[]) {
  await page.evaluate(async (items) => {
    const session = JSON.parse(localStorage.getItem('kurio.session') ?? 'null') as { token: string } | null
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (session) headers.Authorization = `Bearer ${session.token}`
    else {
      // mesmo id que a app usará (cria se ainda não existir)
      let id = localStorage.getItem('kurio.guestCartId')
      if (!id) { id = crypto.randomUUID(); localStorage.setItem('kurio.guestCartId', id) }
      headers['X-Cart-Id'] = id
    }
    for (const i of items) {
      const r = await fetch('/api/cart/items', { method: 'POST', headers, body: JSON.stringify({ editionId: 'open', quantity: 1, ...i }) })
      if (!r.ok) throw new Error(`addToCart falhou: ${r.status} ${await r.text()}`)
    }
  }, items)
}

export const kurio = <A, R>(page: Page, fn: (k: Kurio, arg: A) => R, arg: A) =>
  page.evaluate(([src, a]) => new Function('k', 'a', `return (${src})(k, a)`)(window.__kurio, a) as R, [fn.toString(), arg] as const)

export const EMERALD = 'nft_emerald-ape-042'
export const SAGE = 'nft_sage-nomad-009'
