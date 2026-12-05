/**
 * Handlers REST do MSW — o "backend" da demonstração e dos testes (M1: a app não sabe que é mock).
 * Contratos: src/shared/contracts + docs/06-contratos-api.md.
 */
import { delay, http, HttpResponse, type DefaultBodyType, type HttpResponseResolver, type PathParams } from 'msw'
import {
  AddToCartInput, CatalogSort, CreateOrderInput, LoginInput, NetworkId, PasswordChangeInput, ProfileInput, RegisterInput, WalletInput, WalletSlot,
  type ErrorCode, type NftSummary,
} from '@/shared/contracts'
import { EthAmount } from '@/shared/domain/eth-amount'
import { reference, stableHash, imageSet, type MockDatabase } from './db/mock-database'
import type { ScenarioController } from './scenarios'

type Ctx = { db: MockDatabase; scenarios: ScenarioController }

const error = (status: number, code: ErrorCode, message: string, details?: Record<string, unknown>) =>
  HttpResponse.json({ error: { code, message, ...(details && { details }) } }, { status })

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) =>
  error(422, 'VALIDATION_ERROR', 'Verifique os campos destacados.', { fields: Object.fromEntries(issues.map((i) => [String(i.path[0] ?? 'form'), i.message])) })

const bearer = (request: Request) => request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? null

export function createHandlers({ db, scenarios }: Ctx) {
  /** Aplica latência e falhas de rede/servidor configuradas pelos cenários a toda rota. */
  const route = <P extends PathParams>(method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, resolver: HttpResponseResolver<P, DefaultBodyType>) =>
    http[method]<P>(`/api${path}`, async (info) => {
      const key = `${method.toUpperCase()} /api${path}`
      await delay(scenarios.latency(key))
      if (scenarios.is('offline')) return HttpResponse.error()
      if (scenarios.once('flaky', key)) return error(503, 'UNAVAILABLE', 'Serviço temporariamente indisponível.')
      if (scenarios.is('server-error') && (path.startsWith('/nfts'))) return error(500, 'INTERNAL', 'Falha interna ao consultar o catálogo.')
      return resolver(info)
    })

  /** Resolve o usuário autenticado ou devolve a resposta 401 adequada. */
  const auth = (request: Request) => {
    const token = bearer(request)
    if (token && scenarios.once('session-expired')) db.expireSession(token)
    const user = db.resolveSession(token)
    if (user === 'expired') return { response: error(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente para continuar.') }
    if (!user) return { response: error(401, 'UNAUTHENTICATED', 'Entre na sua conta para continuar.') }
    return { user, token: token! }
  }

  /** Carrinho do usuário autenticado ou do visitante (X-Cart-Id). */
  const cartKey = (request: Request) => {
    const user = db.resolveSession(bearer(request))
    if (user && user !== 'expired') return user.id
    return request.headers.get('X-Cart-Id') ?? 'anonymous'
  }

  const networkOf = (url: string): NetworkId => NetworkId.catch('ethereum').parse(new URL(url).searchParams.get('network') ?? 'ethereum')

  return [
    // ---------- referência ----------
    route('get', '/categories', () => HttpResponse.json(reference.categories)),
    route('get', '/networks', () => HttpResponse.json(reference.networks)),
    route('get', '/wallet-providers', () => HttpResponse.json(reference.walletProviders)),
    route('get', '/blog-posts', () => HttpResponse.json(reference.blogPosts.map(({ imageKey, imageAlt, href: _h, ...p }) => ({ ...p, image: imageSet(imageKey, imageAlt) })))),

    // ---------- catálogo ----------
    route('get', '/nfts/featured', () => {
      const featured = db.nfts.filter((n) => n.featured || n.name === 'Emerald Ape #042' || n.name === 'Golden Beat #207').slice(0, 3)
      return HttpResponse.json(featured.map((n) => db.toSummary(n)))
    }),
    route('get', '/nfts', ({ request }) => {
      const q = new URL(request.url).searchParams
      const list = (k: string) => q.get(k)?.split(',').filter(Boolean) ?? []
      const search = (q.get('q') ?? '').trim().toLowerCase()
      const cats = list('category'), nets = list('network')
      const min = q.get('priceMin'), max = q.get('priceMax')
      const tab = q.get('tab') ?? 'all'
      const sort = CatalogSort.catch('recent').parse(q.get('sort') ?? 'recent')
      const pageSize = Math.min(48, Math.max(1, Number(q.get('pageSize') ?? 9) | 0))
      const price = (s: string) => EthAmount.parse(s)
      const inRange = (p: string) => (!min || !EthAmount.isValid(min) || price(p).compare(price(min)) >= 0) && (!max || !EthAmount.isValid(max) || price(p).compare(price(max)) <= 0)
      const base = scenarios.is('empty') ? [] : db.nfts.filter((n) =>
        (!search || n.name.toLowerCase().includes(search) || n.collection.name.toLowerCase().includes(search) || n.creator.name.toLowerCase().includes(search)) &&
        inRange(n.priceEth) && (tab !== 'new' || n.isNewRelease) && (tab !== 'trending' || n.trendingScore >= 70))
      const byCat = (n: (typeof base)[number]) => !cats.length || cats.includes(n.category)
      const byNet = (n: (typeof base)[number]) => !nets.length || nets.includes(n.network)
      const sorters: Record<string, (a: (typeof base)[number], b: (typeof base)[number]) => number> = {
        recent: (a, b) => b.listedAt.localeCompare(a.listedAt),
        price_asc: (a, b) => price(a.priceEth).compare(price(b.priceEth)) || a.name.localeCompare(b.name),
        price_desc: (a, b) => price(b.priceEth).compare(price(a.priceEth)) || a.name.localeCompare(b.name),
        popular: (a, b) => b.trendingScore - a.trendingScore || a.name.localeCompare(b.name),
      }
      const filtered = base.filter((n) => byCat(n) && byNet(n)).sort(sorters[sort])
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
      const page = Math.min(totalPages, Math.max(1, Number(q.get('page') ?? 1) | 0))
      const prices = db.nfts.map((n) => price(n.priceEth))
      return HttpResponse.json({
        items: filtered.slice((page - 1) * pageSize, page * pageSize).map((n) => db.toSummary(n)),
        page, pageSize, total: filtered.length, totalPages,
        facets: {
          categories: reference.categories.map((c) => ({ ...c, count: base.filter((n) => byNet(n) && n.category === c.id).length })),
          networks: reference.networks.map(({ id, label }) => ({ id, label, count: base.filter((n) => byCat(n) && n.network === id).length })),
          price: { minEth: prices.reduce((a, b) => (a.compare(b) <= 0 ? a : b)).toString(), maxEth: prices.reduce((a, b) => (a.compare(b) >= 0 ? a : b)).toString() },
        },
      })
    }),
    route<{ id: string }>('get', '/nfts/:id/related', ({ params }) => {
      const nft = db.findNft(params.id)
      if (!nft) return error(404, 'NOT_FOUND', 'NFT não encontrado.')
      const same = db.nfts.filter((n) => n.collection.id === nft.collection.id && n.id !== nft.id)
      const others = db.nfts.filter((n) => n.collection.id !== nft.collection.id)
      return HttpResponse.json([...same, ...others].slice(0, 8).map((n) => db.toSummary(n)))
    }),
    route<{ id: string }>('get', '/nfts/:id', ({ params }) => {
      const nft = db.findNft(params.id)
      return nft ? HttpResponse.json(db.toDetail(nft)) : error(404, 'NOT_FOUND', 'NFT não encontrado.')
    }),

    // ---------- sessão e conta ----------
    route('post', '/auth/register', async ({ request }) => {
      const parsed = RegisterInput.safeParse(await request.json())
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      const { username, email, password } = parsed.data
      if (db.findUserByEmail(email)) return error(409, 'EMAIL_TAKEN', 'Já existe uma conta com este e-mail.', { fields: { email: 'Já existe uma conta com este e-mail.' } })
      if (db.findUserByUsername(username)) return error(409, 'USERNAME_TAKEN', 'Este nome de usuário já está em uso.', { fields: { username: 'Este nome de usuário já está em uso.' } })
      const user = await db.createUser({ username, email, password })
      return HttpResponse.json(db.createSession(user), { status: 201 })
    }),
    route('post', '/auth/login', async ({ request }) => {
      const parsed = LoginInput.safeParse(await request.json())
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      const user = db.findUserByEmail(parsed.data.email)
      if (!user || !(await db.verifyPassword(user, parsed.data.password))) return error(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.')
      return HttpResponse.json(db.createSession(user))
    }),
    route('get', '/auth/session', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      return HttpResponse.json({ token: a.token, expiresAt: db.sessionExpiry(a.token), user: db.publicUser(a.user) })
    }),
    route('post', '/auth/logout', ({ request }) => {
      const token = bearer(request)
      if (token) db.deleteSession(token)
      return new HttpResponse(null, { status: 204 })
    }),

    // ---------- perfil ----------
    route('get', '/me/profile', ({ request }) => {
      const a = auth(request)
      return 'response' in a ? a.response : HttpResponse.json(db.publicUser(a.user))
    }),
    route('patch', '/me/profile', async ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const parsed = ProfileInput.safeParse(await request.json())
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      const other = db.findUserByEmail(parsed.data.email)
      if (other && other.id !== a.user.id) return error(409, 'EMAIL_TAKEN', 'Já existe uma conta com este e-mail.', { fields: { email: 'Já existe uma conta com este e-mail.' } })
      const otherName = db.findUserByUsername(parsed.data.username)
      if (otherName && otherName.id !== a.user.id) return error(409, 'USERNAME_TAKEN', 'Este nome de usuário já está em uso.', { fields: { username: 'Este nome de usuário já está em uso.' } })
      db.updateUser(a.user, { ...parsed.data, ensName: parsed.data.ensName || null })
      return HttpResponse.json(db.publicUser(a.user))
    }),
    route('put', '/me/avatar', async ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const { dataUrl } = (await request.json()) as { dataUrl?: string }
      if (!dataUrl?.startsWith('data:image/')) return error(422, 'VALIDATION_ERROR', 'Envie uma imagem válida.', { fields: { avatar: 'Envie uma imagem PNG, JPG ou WebP.' } })
      if (dataUrl.length > 1_400_000) return error(422, 'VALIDATION_ERROR', 'Imagem muito grande.', { fields: { avatar: 'A imagem deve ter no máximo 1 MB.' } })
      db.updateUser(a.user, { avatarUrl: dataUrl })
      return HttpResponse.json(db.publicUser(a.user))
    }),
    route('delete', '/me/avatar', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      db.updateUser(a.user, { avatarUrl: null })
      return HttpResponse.json(db.publicUser(a.user))
    }),
    route('post', '/me/password', async ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const parsed = PasswordChangeInput.safeParse(await request.json())
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      if (!(await db.verifyPassword(a.user, parsed.data.currentPassword))) return error(422, 'VALIDATION_ERROR', 'Senha atual incorreta.', { fields: { currentPassword: 'Senha atual incorreta.' } })
      await db.setPassword(a.user, parsed.data.newPassword)
      return new HttpResponse(null, { status: 204 })
    }),

    // ---------- carteiras ----------
    route('get', '/me/wallets', ({ request }) => {
      const a = auth(request)
      return 'response' in a ? a.response : HttpResponse.json(db.walletsOf(a.user.id))
    }),
    route<{ slot: string }>('put', '/me/wallets/:slot', async ({ request, params }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const slot = WalletSlot.safeParse(params.slot)
      if (!slot.success) return error(404, 'NOT_FOUND', 'Carteira inexistente.')
      const parsed = WalletInput.safeParse(await request.json())
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      const provider = reference.walletProviders.find((p) => p.id === parsed.data.provider)!
      if (!provider.networks.includes(parsed.data.network)) return error(422, 'VALIDATION_ERROR', 'Rede não suportada por esta carteira.', { fields: { network: `${provider.label} não suporta esta rede.` } })
      return HttpResponse.json(db.upsertWallet(a.user.id, slot.data, parsed.data))
    }),
    route('delete', '/me/wallets/secondary', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      db.deleteWallet(a.user.id, 'secondary')
      return new HttpResponse(null, { status: 204 })
    }),
    /** Simulação de conexão da carteira (P2): conecta ou recusa conforme o cenário. */
    route<{ id: string }>('post', '/me/wallets/:id/connect', ({ request, params }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const wallet = db.walletsOf(a.user.id).find((w) => w.id === params.id)
      if (!wallet) return error(404, 'NOT_FOUND', 'Carteira não encontrada.')
      if (scenarios.is('wallet-refuse')) return error(409, 'WALLET_REQUIRED', 'A carteira recusou a conexão. Tente novamente ou escolha outra carteira.')
      return HttpResponse.json({ walletId: wallet.id, connected: true, address: wallet.address, network: wallet.network })
    }),

    // ---------- favoritos ----------
    route('get', '/me/favorites', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      return HttpResponse.json(db.favoritesOf(a.user.id).flatMap((id) => { const n = db.findNft(id); return n ? [db.toSummary(n)] : [] }) satisfies NftSummary[])
    }),
    route<{ nftId: string }>('put', '/me/favorites/:nftId', ({ request, params }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      if (scenarios.is('favorite-fail')) return error(503, 'UNAVAILABLE', 'Não foi possível salvar o favorito agora.')
      if (!db.findNft(params.nftId)) return error(404, 'NOT_FOUND', 'NFT não encontrado.')
      db.setFavorite(a.user.id, params.nftId, true)
      return new HttpResponse(null, { status: 204 })
    }),
    route<{ nftId: string }>('delete', '/me/favorites/:nftId', ({ request, params }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      if (scenarios.is('favorite-fail')) return error(503, 'UNAVAILABLE', 'Não foi possível remover o favorito agora.')
      db.setFavorite(a.user.id, params.nftId, false)
      return new HttpResponse(null, { status: 204 })
    }),

    // ---------- carrinho ----------
    route('get', '/cart', ({ request }) => HttpResponse.json(db.cartView(cartKey(request), networkOf(request.url)))),
    route('post', '/cart/items', async ({ request }) => {
      const parsed = AddToCartInput.safeParse(await request.json())
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      const { nftId, editionId, quantity } = parsed.data
      const nft = db.findNft(nftId)
      const edition = nft?.editions.find((e) => e.id === editionId)
      if (!nft || !edition) return error(404, 'NOT_FOUND', 'NFT ou edição inexistente.')
      const cart = db.cart(cartKey(request))
      const item = cart.items.find((i) => i.nftId === nftId && i.editionId === editionId)
      const next = (item?.quantity ?? 0) + quantity
      if (next > edition.available) {
        return error(409, 'INSUFFICIENT_AVAILABILITY', edition.available === 0 ? 'Esta edição está esgotada.' : `Disponível: ${edition.available}${item ? ` (você já tem ${item.quantity} no carrinho)` : ''}.`, { available: edition.available })
      }
      if (item) item.quantity = next
      else cart.items.push({ nftId, editionId, quantity })
      db.save()
      return HttpResponse.json(db.cartView(cartKey(request)))
    }),
    route<{ itemId: string }>('patch', '/cart/items/:itemId', async ({ request, params }) => {
      const { quantity } = (await request.json()) as { quantity: number }
      const cart = db.cart(cartKey(request))
      const [nftId, editionId] = params.itemId.split(':')
      const item = cart.items.find((i) => i.nftId === nftId && i.editionId === editionId)
      if (!item) return error(404, 'NOT_FOUND', 'Item não está no carrinho.')
      if (!Number.isInteger(quantity) || quantity < 1) return error(422, 'VALIDATION_ERROR', 'Quantidade inválida.', { fields: { quantity: 'Informe uma quantidade inteira maior que zero.' } })
      const available = db.findNft(item.nftId)?.editions.find((e) => e.id === item.editionId)?.available ?? 0
      if (quantity > available && quantity > item.quantity) return error(409, 'INSUFFICIENT_AVAILABILITY', `Disponível: ${available}.`, { available })
      item.quantity = quantity
      db.save()
      return HttpResponse.json(db.cartView(cartKey(request)))
    }),
    route<{ itemId: string }>('delete', '/cart/items/:itemId', ({ request, params }) => {
      const cart = db.cart(cartKey(request))
      cart.items = cart.items.filter((i) => `${i.nftId}:${i.editionId}` !== params.itemId)
      if (!cart.items.length) cart.couponCode = null
      db.save()
      return HttpResponse.json(db.cartView(cartKey(request)))
    }),
    route('put', '/cart/coupon', async ({ request }) => {
      const { code } = (await request.json()) as { code?: string }
      if (!code?.trim()) return error(422, 'VALIDATION_ERROR', 'Informe o código.', { fields: { code: 'Informe o código promocional.' } })
      const key = cartKey(request)
      const subtotal = EthAmount.parse(db.cartView(key).quote.subtotalEth)
      const problem = db.couponProblem(code, subtotal)
      if (problem) return error(422, problem.code as ErrorCode, problem.message, { fields: { code: problem.message } })
      db.cart(key).couponCode = code.trim().toUpperCase()
      db.save()
      return HttpResponse.json(db.cartView(key))
    }),
    route('delete', '/cart/coupon', ({ request }) => {
      db.cart(cartKey(request)).couponCode = null
      db.save()
      return HttpResponse.json(db.cartView(cartKey(request)))
    }),
    route('post', '/cart/merge', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const guest = request.headers.get('X-Cart-Id')
      if (guest) db.mergeCarts(guest, a.user.id)
      return HttpResponse.json(db.cartView(a.user.id))
    }),

    // ---------- checkout / cotação ----------
    route('get', '/checkout/quote', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const view = db.cartView(a.user.id, networkOf(request.url))
      const first = view.items[0]
      if (first && (scenarios.once('price-change') || scenarios.once('sold-out'))) {
        const soldOut = scenarios.is('sold-out')
        setTimeout(() => {
          const nft = db.findNft(first.nftId)
          if (!nft) return
          if (soldOut) db.updateNft(nft.id, { editions: nft.editions.map((e) => (e.id === first.editionId ? { ...e, available: 0 } : e)) })
          else db.updateNft(nft.id, { priceEth: EthAmount.parse(nft.priceEth).plus(EthAmount.parse('0.10')).toString() })
        }, 3000)
      }
      return HttpResponse.json(view.quote)
    }),

    // ---------- pedidos ----------
    route('post', '/orders', async ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const key = request.headers.get('Idempotency-Key')
      if (!key) return error(422, 'VALIDATION_ERROR', 'Header Idempotency-Key é obrigatório.')
      const body = await request.json()
      const parsed = CreateOrderInput.safeParse(body)
      if (!parsed.success) return fieldErrors(parsed.error.issues)
      const requestHash = stableHash({ user: a.user.id, body: parsed.data })

      const existing = db.findOrderByKey(key)
      if (existing) {
        if (existing.userId !== a.user.id || existing.requestHash !== requestHash) return error(409, 'IDEMPOTENCY_CONFLICT', 'Esta tentativa de compra já foi usada com outro conteúdo.')
        return HttpResponse.json(db.orderView(db.findOrder(existing.id)!), { status: 200 })
      }

      const { checkout, quoteVersion } = parsed.data
      const wallet = db.walletsOf(a.user.id).find((w) => w.id === checkout.walletId)
      if (!wallet) return error(422, 'WALLET_REQUIRED', 'Selecione uma carteira cadastrada.', { fields: { walletId: 'Selecione uma carteira cadastrada.' } })
      const quote = db.cartView(a.user.id, checkout.network).quote
      if (!quote.lines.length) return error(422, 'VALIDATION_ERROR', 'Seu carrinho está vazio.')
      const availability = quote.issues.find((i) => i.code === 'INSUFFICIENT_AVAILABILITY' || i.code === 'NFT_NOT_FOUND')
      if (availability) return error(409, 'INSUFFICIENT_AVAILABILITY', availability.message, { quote })
      if (quote.quoteVersion !== quoteVersion) return error(409, 'QUOTE_CHANGED', 'Os valores do pedido mudaram. Revise e confirme novamente.', { quote })

      const order = db.createOrder({
        user: a.user, cartKey: a.user.id, quote, checkout, wallet, idempotencyKey: key, requestHash,
        outcome: scenarios.is('payment-rejected') ? 'rejected' : 'confirmed',
      })
      if (scenarios.once('order-timeout')) await delay(12_000) // o cliente desiste antes; o pedido já existe
      return HttpResponse.json(db.orderView(order), { status: 201 })
    }),
    route('get', '/orders', ({ request }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      return HttpResponse.json(db.ordersOf(a.user.id).map((o) => db.orderView(o)).reverse())
    }),
    route<{ id: string }>('get', '/orders/:id', ({ request, params }) => {
      const a = auth(request)
      if ('response' in a) return a.response
      const order = db.findOrder(params.id)
      if (!order) return error(404, 'NOT_FOUND', 'Pedido não encontrado.')
      if (order.userId !== a.user.id) return error(403, 'FORBIDDEN', 'Este pedido pertence a outra conta.')
      return HttpResponse.json(db.orderView(order))
    }),

    // qualquer outra rota da API → 404 no formato do contrato
    http.all('/api/*', () => error(404, 'NOT_FOUND', 'Rota inexistente.')),
  ]
}
