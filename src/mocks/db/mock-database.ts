/**
 * Banco de dados do backend simulado (vive só dentro dos mocks — a app nunca importa isto).
 * - Estado único e consistente entre catálogo, favoritos, carrinho, perfil, carteiras e pedidos (M2).
 * - Persistido em localStorage para sobreviver a refresh; reset() restaura o cenário conhecido (M3).
 * - Mudanças relevantes publicam eventos no EventBus → o servidor Socket.IO simulado os emite (M9).
 */
import { EthAmount } from '@/shared/domain/eth-amount'
import type {
  Cart, CartItem, Edition, EditionId, NetworkId, NftDetail, NftSummary, Order, Quote, QuoteIssue, QuoteLine, User, Wallet,
  WalletProviderId, WalletSlot, RealtimeEvent, CheckoutInput,
} from '@/shared/contracts'
import blogPostsJson from '../fixtures/blog-posts.json'
import categoriesJson from '../fixtures/categories.json'
import couponsJson from '../fixtures/coupons.json'
import networksJson from '../fixtures/networks.json'
import nftsJson from '../fixtures/nfts.json'
import ordersJson from '../fixtures/orders.json'
import usersJson from '../fixtures/users.json'
import walletProvidersJson from '../fixtures/wallet-providers.json'
import walletsJson from '../fixtures/wallets.json'
import { EventBus } from './event-bus'

// ---------- registros internos (formato das fixtures) ----------
type NftRecord = Omit<NftDetail, 'image' | 'gallery' | 'isAvailable'> & { imageKey: string; imageAlt: string; gallery: string[]; featured: boolean }
type UserRecord = User & { passwordHash: string; passwordSalt: string; sessionTtlSeconds: number }
type CartRecord = { id: string; items: { nftId: string; editionId: EditionId; quantity: number }[]; couponCode: string | null }
type OrderRecord = Order & { userId: string; idempotencyKey: string; requestHash: string; settleAt: number | null; outcome: 'confirmed' | 'rejected'; walletId: string; checkout: CheckoutInput | null }
type Coupon = { code: string; kind: 'percent' | 'fixed'; value: string; minSubtotalEth: string | null; expiresAt: string; label: string }

type State = {
  schema: number
  nfts: NftRecord[]
  users: UserRecord[]
  sessions: Record<string, { userId: string; expiresAt: number }>
  wallets: (Wallet & { userId: string })[]
  favorites: Record<string, string[]>
  carts: Record<string, CartRecord>
  orders: OrderRecord[]
  seenEventIds: number
}

const STORAGE_KEY = 'kurio.mock-db'
const SCHEMA = 3
const SETTLE_MS = 2500

export const reference = {
  categories: categoriesJson,
  networks: networksJson as { id: NetworkId; label: string; networkFeeEth: string; explorer: { name: string; txUrl: string } }[],
  walletProviders: walletProvidersJson as { id: WalletProviderId; label: string; mark: string; networks: NetworkId[] }[],
  coupons: couponsJson as Coupon[],
  blogPosts: blogPostsJson,
}

export const imageSet = (key: string, alt: string) => ({
  alt, thumb: `/images/nfts/${key}-160.webp`, card: `/images/nfts/${key}-480.webp`, full: `/images/nfts/${key}-960.webp`,
})

function initialState(): State {
  const wallets = (walletsJson as unknown as (Wallet & { userId: string; ensName: string | null; secondaryAddressOrEns: string | null })[]).map((w) => ({
    ...w, ensName: w.ensName ?? '', secondaryAddressOrEns: w.secondaryAddressOrEns ?? '',
  }))
  const orders = (ordersJson as unknown as (Omit<OrderRecord, 'lines'> & { walletProvider: WalletProviderId; lines: (Omit<QuoteLine, 'image' | 'nftVersion' | 'itemId'> & { imageKey: string })[] })[]).map((o) => {
    const nft = (nftsJson as unknown as NftRecord[]).find((n) => n.id === o.lines[0]?.nftId)
    return {
      ...o,
      lines: o.lines.map(({ imageKey, ...l }) => ({ ...l, image: imageSet(imageKey, nft?.imageAlt ?? l.name), nftVersion: 1 })),
      rejectionReason: null, walletAddress: wallets.find((w) => w.id === o.walletId)?.address ?? '',
      explorerUrl: `https://etherscan.io/tx/${o.txHash}`, requestHash: 'seed', settleAt: null, outcome: 'confirmed' as const, checkout: null,
      couponCode: o.couponCode ?? null,
    }
  })
  return {
    schema: SCHEMA,
    nfts: structuredClone(nftsJson) as unknown as NftRecord[],
    users: structuredClone(usersJson) as unknown as UserRecord[],
    sessions: {},
    wallets,
    favorites: { usr_nova: ['nft_violet-nomad-314', 'nft_golden-beat-207'] },
    carts: {},
    orders: orders as unknown as OrderRecord[],
    seenEventIds: 0,
  }
}

// ---------- utilidades ----------
const fnv = (text: string) => {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(16).padStart(8, '0')
}
export const stableHash = (value: unknown) => fnv(JSON.stringify(value))
const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('')

export async function hashPassword(salt: string, password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + password))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export class MockDatabase {
  readonly events = new EventBus<RealtimeEvent>()
  private state: State
  private timers = new Map<string, ReturnType<typeof setTimeout>>()

  constructor() {
    this.state = this.load()
    this.resumePendingOrders()
  }

  // ---------- persistência ----------
  private load(): State {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as State
        if (parsed.schema === SCHEMA) return parsed
      }
    } catch { /* estado corrompido → recomeça */ }
    return initialState()
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state))
  }

  /** Restaura integralmente o cenário conhecido (fixtures). */
  reset() {
    for (const t of this.timers.values()) clearTimeout(t)
    this.timers.clear()
    this.state = initialState()
    this.save()
  }

  // ---------- catálogo ----------
  get nfts(): readonly NftRecord[] {
    return this.state.nfts
  }

  findNft(idOrSlug: string): NftRecord | undefined {
    return this.state.nfts.find((n) => n.id === idOrSlug || n.slug === idOrSlug)
  }

  toSummary(n: NftRecord): NftSummary {
    return {
      id: n.id, slug: n.slug, name: n.name, tokenId: n.tokenId, collection: n.collection, category: n.category, network: n.network,
      priceEth: n.priceEth, compareAtPriceEth: n.compareAtPriceEth, badges: n.badges, image: imageSet(n.imageKey, n.imageAlt),
      isAvailable: n.editions.some((e) => e.available > 0), version: n.version,
    }
  }

  toDetail(n: NftRecord): NftDetail {
    const { imageKey, imageAlt, gallery, featured: _featured, ...rest } = n
    return { ...rest, ...this.toSummary(n), image: imageSet(imageKey, imageAlt), gallery: gallery.map((k) => imageSet(k, imageAlt)) }
  }

  /** Altera preço/disponibilidade de um NFT, incrementa a versão e publica nft.updated (M9). */
  /** silent: muda o dado sem emitir evento (simula evento perdido — só o REST conhece o valor novo). */
  updateNft(nftId: string, patch: { priceEth?: string; compareAtPriceEth?: string | null; editions?: Edition[] }, { silent = false } = {}) {
    const nft = this.findNft(nftId)
    if (!nft) return
    Object.assign(nft, patch)
    nft.version += 1
    this.save()
    if (silent) return
    this.events.emit({
      eventId: `evt_${++this.state.seenEventIds}`, type: 'nft.updated', resourceId: nft.id, version: nft.version, occurredAt: new Date().toISOString(),
      data: { priceEth: nft.priceEth, compareAtPriceEth: nft.compareAtPriceEth, editions: nft.editions, isAvailable: nft.editions.some((e) => e.available > 0) },
    })
  }

  // ---------- usuários e sessões ----------
  findUserByEmail(email: string) {
    return this.state.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
  }

  findUserByUsername(username: string) {
    return this.state.users.find((u) => u.username.toLowerCase() === username.toLowerCase())
  }

  findUser(id: string) {
    return this.state.users.find((u) => u.id === id)
  }

  publicUser(u: UserRecord): User {
    const { passwordHash: _h, passwordSalt: _s, sessionTtlSeconds: _t, ...user } = u
    return user
  }

  async createUser(input: { username: string; email: string; password: string }): Promise<UserRecord> {
    const salt = hex(8)
    const user: UserRecord = {
      id: `usr_${hex(6)}`, displayName: input.username, username: input.username, email: input.email, ensName: null, walletAlias: '',
      avatarUrl: null, createdAt: new Date().toISOString(), passwordSalt: salt, passwordHash: await hashPassword(salt, input.password), sessionTtlSeconds: 1800,
    }
    this.state.users.push(user)
    this.save()
    return user
  }

  async verifyPassword(user: UserRecord, password: string) {
    return (await hashPassword(user.passwordSalt, password)) === user.passwordHash
  }

  async setPassword(user: UserRecord, password: string) {
    user.passwordSalt = hex(8)
    user.passwordHash = await hashPassword(user.passwordSalt, password)
    this.save()
  }

  createSession(user: UserRecord) {
    const token = `tok_${hex(16)}`
    const expiresAt = Date.now() + user.sessionTtlSeconds * 1000
    this.state.sessions[token] = { userId: user.id, expiresAt }
    this.save()
    return { token, expiresAt: new Date(expiresAt).toISOString(), user: this.publicUser(user) }
  }

  /** null = sem token/sessão inválida; 'expired' = token válido mas vencido. */
  resolveSession(token: string | null): UserRecord | null | 'expired' {
    if (!token) return null
    const s = this.state.sessions[token]
    if (!s) return null
    if (s.expiresAt < Date.now()) return 'expired'
    return this.findUser(s.userId) ?? null
  }

  sessionExpiry(token: string) {
    return new Date(this.state.sessions[token]?.expiresAt ?? 0).toISOString()
  }

  /** Força a expiração imediata (cenário session-expired). */
  expireSession(token: string) {
    const s = this.state.sessions[token]
    if (s) { s.expiresAt = Date.now() - 1; this.save() }
  }

  deleteSession(token: string) {
    delete this.state.sessions[token]
    this.save()
  }

  updateUser(user: UserRecord, patch: Partial<User>) {
    Object.assign(user, patch)
    this.save()
  }

  // ---------- carteiras ----------
  walletsOf(userId: string): Wallet[] {
    return this.state.wallets.filter((w) => w.userId === userId).map(({ userId: _u, ...w }) => w)
  }

  upsertWallet(userId: string, slot: WalletSlot, input: Omit<Wallet, 'id' | 'slot'>): Wallet {
    const existing = this.state.wallets.find((w) => w.userId === userId && w.slot === slot)
    if (existing) Object.assign(existing, input)
    else this.state.wallets.push({ ...input, id: `wal_${hex(6)}`, slot, userId })
    this.save()
    return this.walletsOf(userId).find((w) => w.slot === slot)!
  }

  deleteWallet(userId: string, slot: WalletSlot) {
    this.state.wallets = this.state.wallets.filter((w) => !(w.userId === userId && w.slot === slot))
    this.save()
  }

  // ---------- favoritos ----------
  favoritesOf(userId: string): string[] {
    return this.state.favorites[userId] ?? []
  }

  setFavorite(userId: string, nftId: string, on: boolean) {
    const set = new Set(this.favoritesOf(userId))
    if (on) set.add(nftId)
    else set.delete(nftId)
    this.state.favorites[userId] = [...set]
    this.save()
  }

  // ---------- carrinho ----------
  cart(key: string): CartRecord {
    this.state.carts[key] ??= { id: `cart_${hex(6)}`, items: [], couponCode: null }
    return this.state.carts[key]
  }

  /** Une o carrinho do visitante ao do usuário respeitando a disponibilidade (K2). */
  mergeCarts(guestKey: string, userKey: string) {
    const guest = this.state.carts[guestKey]
    if (!guest) return
    const target = this.cart(userKey)
    for (const item of guest.items) {
      const existing = target.items.find((i) => i.nftId === item.nftId && i.editionId === item.editionId)
      const available = this.findNft(item.nftId)?.editions.find((e) => e.id === item.editionId)?.available ?? 0
      if (existing) existing.quantity = Math.min(existing.quantity + item.quantity, Math.max(available, existing.quantity))
      else target.items.push({ ...item, quantity: Math.min(item.quantity, Math.max(available, 1)) })
    }
    target.couponCode ??= guest.couponCode
    delete this.state.carts[guestKey]
    this.save()
  }

  cartView(key: string, network: NetworkId = 'ethereum'): Cart {
    const cart = this.cart(key)
    const items: CartItem[] = cart.items.flatMap((i) => {
      const nft = this.findNft(i.nftId)
      const edition = nft?.editions.find((e) => e.id === i.editionId)
      if (!nft || !edition) return []
      return [{ id: `${i.nftId}:${i.editionId}`, nftId: i.nftId, editionId: i.editionId, quantity: i.quantity, nft: this.toSummary(nft), editionLabel: edition.label, available: edition.available }]
    })
    return { id: cart.id, items, couponCode: cart.couponCode, quote: this.quote(cart, network, key) }
  }

  findCoupon(code: string) {
    return reference.coupons.find((c) => c.code === code.trim().toUpperCase())
  }

  couponProblem(code: string, subtotal: EthAmount): QuoteIssue | null {
    const c = this.findCoupon(code)
    if (!c) return { code: 'COUPON_INVALID', couponCode: code, message: 'Código promocional inválido.' }
    if (Date.parse(c.expiresAt) < Date.now()) return { code: 'COUPON_EXPIRED', couponCode: c.code, message: 'Este código promocional expirou.' }
    if (c.minSubtotalEth && subtotal.compare(EthAmount.parse(c.minSubtotalEth)) < 0) return { code: 'COUPON_MIN_SUBTOTAL', couponCode: c.code, message: `Válido para compras a partir de ${c.minSubtotalEth} ETH.` }
    return null
  }

  /** Cotação: a referência de valores para carrinho e checkout (K4/K6). */
  quote(cart: CartRecord, network: NetworkId, ownerKey?: string): Quote {
    const issues: QuoteIssue[] = []
    const lines: QuoteLine[] = cart.items.flatMap((i) => {
      const nft = this.findNft(i.nftId)
      const edition = nft?.editions.find((e) => e.id === i.editionId)
      if (!nft || !edition) { issues.push({ code: 'NFT_NOT_FOUND', nftId: i.nftId, message: 'Item não está mais disponível.' }); return [] }
      const available = edition.available + (ownerKey ? this.reservedBy(ownerKey, nft.id, edition.id) : 0)
      if (i.quantity > available) {
        issues.push({ code: 'INSUFFICIENT_AVAILABILITY', nftId: nft.id, editionId: edition.id, available,
          message: available === 0 ? `${nft.name} (${edition.label}) esgotou.` : `Restam apenas ${available} de ${nft.name} (${edition.label}).` })
      }
      const unit = EthAmount.parse(nft.priceEth)
      return [{ itemId: `${nft.id}:${edition.id}`, nftId: nft.id, editionId: edition.id, quantity: i.quantity, name: nft.name, tokenId: nft.tokenId,
        image: imageSet(nft.imageKey, nft.imageAlt), unitPriceEth: unit.toString(), lineTotalEth: unit.times(i.quantity).toString(), nftVersion: nft.version }]
    })
    const subtotal = EthAmount.sum(lines.map((l) => EthAmount.parse(l.lineTotalEth)))
    let discount = EthAmount.ZERO
    let coupon: Quote['coupon'] = null
    if (cart.couponCode) {
      const problem = this.couponProblem(cart.couponCode, subtotal)
      if (problem) issues.push(problem)
      else {
        const c = this.findCoupon(cart.couponCode)!
        discount = (c.kind === 'percent' ? subtotal.percent(c.value) : EthAmount.parse(c.value)).min(subtotal)
        coupon = { code: c.code, label: c.label }
      }
    }
    const fee = lines.length ? EthAmount.parse(reference.networks.find((n) => n.id === network)!.networkFeeEth) : EthAmount.ZERO
    const totals = { subtotalEth: subtotal.toString(), discountEth: discount.toString(), networkFeeEth: fee.toString(), totalEth: subtotal.minus(discount).plus(fee).toString() }
    const quoteVersion = stableHash({ network, coupon: coupon?.code ?? null, lines: lines.map((l) => [l.nftId, l.editionId, l.quantity, l.unitPriceEth]), totals })
    return { quoteVersion, network, lines, ...totals, coupon, issues }
  }

  /** Quantidade reservada por pedidos PENDENTES do próprio usuário (não conta como indisponível para ele). */
  reservedBy(userId: string, nftId: string, editionId: string) {
    return this.state.orders
      .filter((o) => o.userId === userId && o.status === 'pending')
      .flatMap((o) => o.lines)
      .filter((l) => l.nftId === nftId && l.editionId === editionId)
      .reduce((sum, l) => sum + l.quantity, 0)
  }

  // ---------- pedidos ----------
  orderView(o: OrderRecord): Order {
    const { userId: _u, idempotencyKey: _k, requestHash: _r, settleAt: _s, outcome: _o, walletId: _w, checkout: _c, ...order } = o
    return order
  }

  findOrder(id: string) {
    this.settleDueOrders()
    return this.state.orders.find((o) => o.id === id)
  }

  findOrderByKey(key: string) {
    return this.state.orders.find((o) => o.idempotencyKey === key)
  }

  ordersOf(userId: string) {
    this.settleDueOrders()
    return this.state.orders.filter((o) => o.userId === userId)
  }

  /** Cria pedido pendente: reserva disponibilidade e agenda a liquidação (confirmação/recusa). */
  createOrder(args: { user: UserRecord; cartKey: string; quote: Quote; checkout: CheckoutInput; wallet: Wallet; idempotencyKey: string; requestHash: string; outcome: 'confirmed' | 'rejected' }): OrderRecord {
    const { quote } = args
    for (const line of quote.lines) {
      const nft = this.findNft(line.nftId)!
      const editions = nft.editions.map((e) => (e.id === line.editionId ? { ...e, available: e.available - line.quantity } : e))
      this.updateNft(nft.id, { editions })
    }
    const order: OrderRecord = {
      id: `ord_${hex(6)}`, status: 'pending', rejectionReason: null, network: quote.network, walletProvider: args.wallet.provider, walletAddress: args.wallet.address,
      lines: quote.lines.map(({ itemId: _i, ...l }) => l), subtotalEth: quote.subtotalEth, discountEth: quote.discountEth, networkFeeEth: quote.networkFeeEth,
      totalEth: quote.totalEth, couponCode: quote.coupon?.code ?? null, txHash: null, explorerUrl: null, createdAt: new Date().toISOString(), confirmedAt: null,
      version: 1, userId: args.user.id, idempotencyKey: args.idempotencyKey, requestHash: args.requestHash, settleAt: Date.now() + SETTLE_MS,
      outcome: args.outcome, walletId: args.wallet.id, checkout: args.checkout,
    }
    this.state.orders.push(order)
    this.save()
    this.scheduleSettlement(order)
    return order
  }

  private scheduleSettlement(order: OrderRecord) {
    if (order.settleAt === null) return
    const wait = Math.max(0, order.settleAt - Date.now())
    this.timers.set(order.id, setTimeout(() => this.settle(order.id), wait))
  }

  private resumePendingOrders() {
    for (const o of this.state.orders) if (o.status === 'pending') this.scheduleSettlement(o)
  }

  private settleDueOrders() {
    for (const o of this.state.orders) if (o.status === 'pending' && o.settleAt !== null && o.settleAt <= Date.now()) this.settle(o.id)
  }

  /** Estados terminais não mudam mais (RT7). */
  private settle(orderId: string) {
    const order = this.state.orders.find((o) => o.id === orderId)
    if (!order || order.status !== 'pending') return
    this.timers.delete(orderId)
    order.settleAt = null
    order.version += 1
    if (order.outcome === 'confirmed') {
      order.status = 'confirmed'
      order.txHash = `0x${hex(32)}`
      order.confirmedAt = new Date().toISOString()
      const explorer = reference.networks.find((n) => n.id === order.network)!.explorer
      order.explorerUrl = explorer.txUrl.replace('{hash}', order.txHash)
      // remove do carrinho apenas o que foi comprado (P7)
      const cart = this.cart(order.userId)
      for (const line of order.lines) {
        const item = cart.items.find((i) => i.nftId === line.nftId && i.editionId === line.editionId)
        if (item) item.quantity -= line.quantity
      }
      cart.items = cart.items.filter((i) => i.quantity > 0)
      if (!cart.items.length) cart.couponCode = null
    } else {
      order.status = 'rejected'
      order.rejectionReason = 'O pagamento foi recusado pela carteira. Nenhum valor foi cobrado e seus itens continuam no carrinho.'
      for (const line of order.lines) {
        const nft = this.findNft(line.nftId)
        if (!nft) continue
        this.updateNft(nft.id, { editions: nft.editions.map((e) => (e.id === line.editionId ? { ...e, available: e.available + line.quantity } : e)) })
      }
    }
    this.save()
    this.events.emit({
      eventId: `evt_${++this.state.seenEventIds}`, type: 'order.updated', resourceId: order.id, version: order.version, occurredAt: new Date().toISOString(),
      data: { status: order.status, txHash: order.txHash, rejectionReason: order.rejectionReason, explorerUrl: order.explorerUrl },
    })
  }

  /** Para cenários: dono do pedido (eventos privados). */
  orderOwner(orderId: string) {
    return this.state.orders.find((o) => o.id === orderId)?.userId ?? null
  }
}
