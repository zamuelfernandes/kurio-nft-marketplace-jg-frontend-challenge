/**
 * Contratos da API (REST + eventos). FONTE ÚNICA de tipos:
 *  - a app valida respostas com estes schemas (transporte → estado → UI tipados);
 *  - os mocks MSW produzem respostas com os mesmos tipos.
 * Documentação humana: docs/06-contratos-api.md.
 */
import { z } from 'zod'

// ---------- primitivos ----------
export const EthString = z.string().regex(/^\d+(\.\d+)?$/, 'Valor ETH deve ser string decimal')
export const IsoDate = z.string()
export const NetworkId = z.enum(['ethereum', 'polygon', 'solana'])
export const WalletProviderId = z.enum(['metamask', 'walletconnect', 'coinbase'])
export const EditionId = z.enum(['1-1', '1-10', '1-50', 'open'])
export const CatalogTab = z.enum(['all', 'new', 'trending'])
export const CatalogSort = z.enum(['recent', 'price_asc', 'price_desc', 'popular'])
export type NetworkId = z.infer<typeof NetworkId>
export type WalletProviderId = z.infer<typeof WalletProviderId>
export type EditionId = z.infer<typeof EditionId>
export type CatalogTab = z.infer<typeof CatalogTab>
export type CatalogSort = z.infer<typeof CatalogSort>

// ---------- erros ----------
export const ErrorCode = z.enum([
  'VALIDATION_ERROR', 'UNAUTHENTICATED', 'SESSION_EXPIRED', 'INVALID_CREDENTIALS', 'FORBIDDEN', 'NOT_FOUND',
  'EMAIL_TAKEN', 'USERNAME_TAKEN', 'INSUFFICIENT_AVAILABILITY', 'QUOTE_CHANGED', 'IDEMPOTENCY_CONFLICT',
  'COUPON_INVALID', 'COUPON_EXPIRED', 'COUPON_MIN_SUBTOTAL', 'WALLET_REQUIRED', 'UNAVAILABLE', 'INTERNAL',
])
export type ErrorCode = z.infer<typeof ErrorCode>
export const ApiErrorBody = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.object({ fields: z.record(z.string(), z.string()).optional() }).passthrough().optional(),
  }),
})
export type ApiErrorBody = z.infer<typeof ApiErrorBody>

// ---------- referência ----------
export const Category = z.object({ id: z.string(), label: z.string() })
export const Network = z.object({
  id: NetworkId, label: z.string(), networkFeeEth: EthString,
  explorer: z.object({ name: z.string(), txUrl: z.string() }),
})
export const WalletProvider = z.object({ id: WalletProviderId, label: z.string(), mark: z.string(), networks: z.array(NetworkId) })
export type Category = z.infer<typeof Category>
export type Network = z.infer<typeof Network>
export type WalletProvider = z.infer<typeof WalletProvider>

export const ImageSet = z.object({ alt: z.string(), thumb: z.string(), card: z.string(), full: z.string() })
export type ImageSet = z.infer<typeof ImageSet>

export const BlogPost = z.object({
  id: z.string(), title: z.string(), excerpt: z.string(), publishedAt: z.string(), readingMinutes: z.number(), image: ImageSet,
})
export type BlogPost = z.infer<typeof BlogPost>

// ---------- NFTs ----------
export const Edition = z.object({ id: EditionId, label: z.string(), supply: z.number().int().nullable(), available: z.number().int() })
export type Edition = z.infer<typeof Edition>

export const NftSummary = z.object({
  id: z.string(), slug: z.string(), name: z.string(), tokenId: z.string(),
  collection: z.object({ id: z.string(), name: z.string() }),
  category: z.string(), network: NetworkId,
  priceEth: EthString, compareAtPriceEth: EthString.nullable(),
  badges: z.array(z.enum(['rare'])), image: ImageSet, isAvailable: z.boolean(), version: z.number().int(),
})
export type NftSummary = z.infer<typeof NftSummary>

export const NftDetail = NftSummary.extend({
  creator: z.object({ id: z.string(), name: z.string() }),
  summary: z.string(), description: z.string(), attributes: z.array(z.string()),
  rating: z.number(), reviewsCount: z.number().int(),
  contract: z.object({ address: z.string(), standard: z.string(), verified: z.boolean() }),
  royaltyPct: z.number(), mintedOn: z.string(), editions: z.array(Edition), gallery: z.array(ImageSet),
  listedAt: IsoDate, isNewRelease: z.boolean(), trendingScore: z.number(),
})
export type NftDetail = z.infer<typeof NftDetail>

const FacetOption = z.object({ id: z.string(), label: z.string(), count: z.number().int() })
export const NftPage = z.object({
  items: z.array(NftSummary), page: z.number().int(), pageSize: z.number().int(), total: z.number().int(), totalPages: z.number().int(),
  facets: z.object({ categories: z.array(FacetOption), networks: z.array(FacetOption), price: z.object({ minEth: EthString, maxEth: EthString }) }),
})
export type NftPage = z.infer<typeof NftPage>

export const CatalogQuery = z.object({
  q: z.string().optional(),
  category: z.array(z.string()).optional(),
  network: z.array(NetworkId).optional(),
  priceMin: EthString.optional(),
  priceMax: EthString.optional(),
  tab: CatalogTab.optional(),
  sort: CatalogSort.optional(),
  page: z.number().int().min(1).optional(),
})
export type CatalogQuery = z.infer<typeof CatalogQuery>

// ---------- conta ----------
export const User = z.object({
  id: z.string(), displayName: z.string(), username: z.string(), email: z.string(),
  ensName: z.string().nullable(), walletAlias: z.string(), avatarUrl: z.string().nullable(), createdAt: IsoDate,
})
export type User = z.infer<typeof User>
export const Session = z.object({ token: z.string(), expiresAt: IsoDate, user: User })
export type Session = z.infer<typeof Session>

export const LoginInput = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.'),
})
export type LoginInput = z.infer<typeof LoginInput>

const password = z.string().min(8, 'Mínimo de 8 caracteres.').regex(/[A-Za-z]/, 'Inclua ao menos uma letra.').regex(/\d/, 'Inclua ao menos um número.')
export const RegisterInput = z.object({
  username: z.string().trim().min(3, 'Mínimo de 3 caracteres.').max(24, 'Máximo de 24 caracteres.').regex(/^[a-z0-9._]+$/i, 'Use letras, números, ponto ou _.'),
  email: z.email('Informe um e-mail válido.'),
  password,
  confirmPassword: z.string(),
}).refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'As senhas não conferem.' })
export type RegisterInput = z.infer<typeof RegisterInput>

export const ProfileInput = z.object({
  displayName: z.string().trim().min(2, 'Mínimo de 2 caracteres.').max(40),
  username: z.string().trim().min(3, 'Mínimo de 3 caracteres.').max(24).regex(/^[a-z0-9._]+$/i, 'Use letras, números, ponto ou _.'),
  email: z.email('Informe um e-mail válido.'),
  ensName: z.string().trim().regex(/^$|^[a-z0-9-]+(\.[a-z0-9-]+)*$/i, 'Nome ENS inválido.'),
  walletAlias: z.string().trim().min(1, 'Informe um apelido.').max(32),
})
export type ProfileInput = z.infer<typeof ProfileInput>

export const PasswordChangeInput = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual.'),
  newPassword: password,
  confirmPassword: z.string(),
}).refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'As senhas não conferem.' })
export type PasswordChangeInput = z.infer<typeof PasswordChangeInput>

export const WalletSlot = z.enum(['primary', 'secondary'])
export type WalletSlot = z.infer<typeof WalletSlot>
export const WalletInput = z.object({
  displayName: z.string().trim().min(2, 'Mínimo de 2 caracteres.'),
  alias: z.string().trim().min(1, 'Informe um apelido.'),
  profileName: z.string().trim().min(1, 'Informe o nome do perfil.'),
  network: NetworkId,
  provider: WalletProviderId,
  address: z.string().trim().regex(/^0x[a-fA-F0-9]{40}$/, 'Endereço deve ter 0x + 40 caracteres hexadecimais.'),
  secondaryAddressOrEns: z.string().trim().regex(/^$|^0x[a-fA-F0-9]{40}$|^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/i, 'Informe um endereço 0x ou nome .eth.'),
  referralCode: z.string().trim().min(1, 'Informe o código de indicação.'),
  email: z.email('Informe um e-mail válido.'),
  ensName: z.string().trim().regex(/^$|^[a-z0-9-]+(\.[a-z0-9-]+)*$/i, 'Nome ENS inválido.'),
})
export type WalletInput = z.infer<typeof WalletInput>
export const Wallet = WalletInput.extend({ id: z.string(), slot: WalletSlot })
export type Wallet = z.infer<typeof Wallet>

// ---------- carrinho e cotação ----------
export const QuoteIssue = z.object({
  code: z.enum(['INSUFFICIENT_AVAILABILITY', 'EDITION_NOT_FOUND', 'NFT_NOT_FOUND', 'COUPON_INVALID', 'COUPON_EXPIRED', 'COUPON_MIN_SUBTOTAL', 'PRICE_CHANGED']),
  nftId: z.string().optional(), editionId: z.string().optional(), available: z.number().optional(), couponCode: z.string().optional(),
  message: z.string(),
})
export type QuoteIssue = z.infer<typeof QuoteIssue>

export const QuoteLine = z.object({
  itemId: z.string(), nftId: z.string(), editionId: EditionId, quantity: z.number().int(),
  name: z.string(), tokenId: z.string(), image: ImageSet, unitPriceEth: EthString, lineTotalEth: EthString, nftVersion: z.number().int(),
})
export type QuoteLine = z.infer<typeof QuoteLine>

export const Quote = z.object({
  /** Assinatura do conteúdo cotado (preços, quantidades, cupom, rede). Muda se qualquer valor mudar. */
  quoteVersion: z.string(),
  network: NetworkId,
  lines: z.array(QuoteLine),
  subtotalEth: EthString, discountEth: EthString, networkFeeEth: EthString, totalEth: EthString,
  coupon: z.object({ code: z.string(), label: z.string() }).nullable(),
  issues: z.array(QuoteIssue),
})
export type Quote = z.infer<typeof Quote>

export const CartItem = z.object({
  id: z.string(), nftId: z.string(), editionId: EditionId, quantity: z.number().int().min(1),
  nft: NftSummary, editionLabel: z.string(), available: z.number().int(),
})
export type CartItem = z.infer<typeof CartItem>
export const Cart = z.object({ id: z.string(), items: z.array(CartItem), couponCode: z.string().nullable(), quote: Quote })
export type Cart = z.infer<typeof Cart>
export const AddToCartInput = z.object({ nftId: z.string(), editionId: EditionId, quantity: z.number().int().min(1) })
export type AddToCartInput = z.infer<typeof AddToCartInput>

// ---------- pedidos ----------
export const OrderStatus = z.enum(['pending', 'confirmed', 'rejected'])
export type OrderStatus = z.infer<typeof OrderStatus>

export const CheckoutInput = z.object({
  displayName: z.string().trim().min(2, 'Informe o nome de exibição.'),
  username: z.string().trim().min(3, 'Informe o nome de usuário.'),
  email: z.email('Informe um e-mail válido.'),
  network: NetworkId,
  walletId: z.string().min(1, 'Selecione uma carteira cadastrada.'),
  provider: WalletProviderId,
  note: z.string().max(280, 'Máximo de 280 caracteres.').optional(),
})
export type CheckoutInput = z.infer<typeof CheckoutInput>

export const CreateOrderInput = z.object({ quoteVersion: z.string(), checkout: CheckoutInput })
export type CreateOrderInput = z.infer<typeof CreateOrderInput>

export const Order = z.object({
  id: z.string(), status: OrderStatus, rejectionReason: z.string().nullable(),
  network: NetworkId, walletProvider: WalletProviderId, walletAddress: z.string(),
  lines: z.array(QuoteLine.omit({ itemId: true })),
  subtotalEth: EthString, discountEth: EthString, networkFeeEth: EthString, totalEth: EthString,
  couponCode: z.string().nullable(), txHash: z.string().nullable(), explorerUrl: z.string().nullable(),
  createdAt: IsoDate, confirmedAt: IsoDate.nullable(), version: z.number().int(),
})
export type Order = z.infer<typeof Order>

// ---------- eventos em tempo real ----------
export const NftUpdatedData = z.object({ priceEth: EthString, compareAtPriceEth: EthString.nullable(), editions: z.array(Edition), isAvailable: z.boolean() })
export const OrderUpdatedData = z.object({ status: OrderStatus, txHash: z.string().nullable(), rejectionReason: z.string().nullable(), explorerUrl: z.string().nullable() })

const envelope = <T extends z.ZodTypeAny, K extends string>(type: K, data: T) =>
  z.object({ eventId: z.string(), type: z.literal(type), resourceId: z.string(), version: z.number().int(), occurredAt: IsoDate, data })
export const NftUpdatedEvent = envelope('nft.updated', NftUpdatedData)
export const OrderUpdatedEvent = envelope('order.updated', OrderUpdatedData)
export type NftUpdatedEvent = z.infer<typeof NftUpdatedEvent>
export type OrderUpdatedEvent = z.infer<typeof OrderUpdatedEvent>
export type RealtimeEvent = NftUpdatedEvent | OrderUpdatedEvent
