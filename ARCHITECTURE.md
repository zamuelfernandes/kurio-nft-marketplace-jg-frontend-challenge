# Arquitetura — Kurio

Marketplace de NFTs (React 19 + TypeScript) com backend **inteiramente simulado no navegador** (MSW + Socket.IO simulado).
Este documento explica as decisões; o [README](README.md) explica como rodar.

## 1. Visão geral das camadas

```
routes/ (TanStack Router, finas)  →  features/*/…-page.tsx (View)  →  use…ViewModel() (hook)  →  features/*/api.ts (Query + Axios)  →  rede
                                                                                                                                   ↓
                                                                                                              MSW (src/mocks) intercepta
```

| Camada | Onde | Responsabilidade |
| --- | --- | --- |
| Rotas | `src/routes/` | URL, validação de search params (`validateSearch` + Zod), guard de autenticação (`_auth.tsx`), prefetch em `loader` |
| Telas | `src/features/<feature>/*-page.tsx` | composição visual; estado de tela num hook "ViewModel" quando há regra (`useCartViewModel`, `useCheckoutViewModel`, `useNftDetailViewModel`) |
| Dados | `src/features/<feature>/api.ts` | funções HTTP + `queryOptions`/mutations do TanStack Query (o cache **é** o repositório) |
| Infra | `src/shared/api` | instância Axios, `ApiError` (erro único), `sessionStore`, chaves de cache (`qk`) |
| Tempo real | `src/shared/realtime` | `RealtimeClient` (socket.io) + `useRealtimeSync` (eventos → cache) |
| Domínio | `src/shared/domain/eth-amount.ts` | `EthAmount`: dinheiro com `BigInt` (18 casas), nunca `number` |
| Contratos | `src/shared/contracts` | schemas Zod = tipos TS + validação em runtime das respostas + formulários; **os mesmos** usados pelo MSW |
| UI | `src/shared/ui` (primitivos estilo shadcn sobre Radix) e `src/shared/components` (componentes do produto) |
| Mocks | `src/mocks` | `MockDatabase` (estado persistido), handlers REST, servidor Socket.IO, cenários |

Regra: a app **não sabe** que fala com mocks — nenhum `if (mock)` fora de `main.tsx` e do painel de cenários (carregado sob demanda).

## 2. Contratos

Todos em `src/shared/contracts/index.ts` (Zod). Toda resposta passa por `schema.safeParse` em `request()` (`src/shared/api/http.ts`); resposta fora do contrato vira `ApiError('invalid-response')` em vez de quebrar a tela.

**Valores em ETH trafegam como string decimal** (`"1.19"`) e são operados com `EthAmount` (BigInt). A UI só *exibe* valores calculados pelo servidor (subtotal, desconto, taxa, total) — nenhuma conta de dinheiro em `number`.

### REST (`/api`)

| Método e rota | Uso | Erros relevantes |
| --- | --- | --- |
| `GET /categories`, `/networks`, `/wallet-providers`, `/blog-posts` | referência (cache infinito) | |
| `GET /nfts?q&category&network&priceMin&priceMax&tab&sort&page&pageSize` | catálogo paginado + facetas | |
| `GET /nfts/featured`, `/nfts/:slug`, `/nfts/:slug/related` | destaque, detalhe, relacionados | `404 NOT_FOUND` |
| `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/session` | sessão (token Bearer) | `INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `USERNAME_TAKEN` |
| `GET/PATCH /me/profile`, `PUT/DELETE /me/avatar`, `POST /me/password` | perfil | `422 VALIDATION_ERROR` com `details.fields` |
| `GET /me/wallets`, `PUT /me/wallets/:slot`, `DELETE /me/wallets/secondary`, `POST /me/wallets/:id/connect` | carteiras e conexão simulada | `WALLET_REQUIRED` (recusa) |
| `GET /me/favorites`, `PUT/DELETE /me/favorites/:nftId` | favoritos | `503` no cenário `favorite-fail` |
| `GET /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/:itemId`, `PUT/DELETE /cart/coupon`, `POST /cart/merge` | carrinho (visitante via `X-Cart-Id`, logado via token) | `INSUFFICIENT_AVAILABILITY`, `COUPON_*` |
| `GET /checkout/quote?network` | cotação assinada (`quoteVersion`) | |
| `POST /orders` (header `Idempotency-Key`) | cria pedido | `QUOTE_CHANGED` / `INSUFFICIENT_AVAILABILITY` (com `details.quote`), `IDEMPOTENCY_CONFLICT` |
| `GET /orders`, `GET /orders/:id` | histórico e recibo | `403` se o pedido é de outra conta |

Formato de erro: `{ error: { code, message, details?: { fields?, ...} } }` — convertido em `ApiError` (kind, status, code, fieldErrors, details). Formulários recebem `fieldErrors` direto nos campos (`applyApiErrors`).

### Eventos Socket.IO

Envelope único: `{ eventId, type, resourceId, version, occurredAt, data }`.

| Evento | `data` | Público |
| --- | --- | --- |
| `nft.updated` | `priceEth, compareAtPriceEth, editions[], isAvailable` | todos |
| `order.updated` | `status, txHash, rejectionReason, explorerUrl` | só conexões do **dono** do pedido |

O token vai na query do handshake; trocar de sessão fecha a conexão e abre outra (`realtime.connect(token)`).

## 3. Sessão

- `sessionStore` (singleton observável) guarda `{ token, expiresAt, user }` em `localStorage` → sobrevive a refresh. *Trade-off*: em produção seria cookie `httpOnly`; aqui não há servidor.
- **Login/cadastro é um dialog sobre a página atual**, controlado pela URL da rota raiz: `?auth=login|register&redirect=<rota>` (`features/auth/auth-search.ts`). "Voltar" fecha o dialog e o estado é compartilhável; `/login` e `/register` continuam como atalhos que levam a esse estado.
- Ações de visitante que exigem conta (Entrar e finalizar, favoritar, abas Favoritos/Perfil do mobile) abrem o dialog **na própria página** e seguem para o destino após entrar. Acesso direto a uma rota privada (`_auth`, `beforeLoad`) leva ao início com o dialog aberto e `redirect` para a rota original.
- **Expiração** (`SESSION_EXPIRED` em qualquer chamada): o interceptor limpa a sessão com motivo `expired`; o `SessionExpiredDialog` abre o login **por cima da tela atual** — nada é desmontado (formulários, filtros e carrinho continuam).
- **Logout**: limpa sessão, `queryClient.clear()` e reconecta o socket como visitante.
- **Isolamento**: toda chave de cache privada contém o `userId` (`['private', userId, …]`) e o login remove `['private']` antes de gravar a nova sessão → outro usuário nunca vê dados do anterior.

## 4. Carrinho

- Visitante: id próprio (`kurio.guestCartId`) enviado em `X-Cart-Id`. No login/cadastro, `POST /cart/merge` une ao carrinho da conta (quantidades somadas e limitadas à disponibilidade) e o id de visitante é descartado.
- Toda mutation devolve o **carrinho completo com a cotação recalculada pelo servidor** → gravado direto no cache (`setQueryData`), sem refetch.
- Item = `nftId:editionId`. A quantidade é limitada pela disponibilidade da edição (stepper desabilita no máximo; o servidor valida de novo).
- Cupons (`KURIO10`, `GENESIS`, `BLACKFRIDAY25`) são validados no servidor; o erro aparece no próprio campo.
- O badge do header soma **unidades** (decisão sobre a inconsistência #6 do Figma).

## 5. Checkout, idempotência e recuperação

1. A tela carrega perfil + carteiras e só então monta o formulário pré-preenchido (sem "piscar" vazio).
2. A rede vem da carteira escolhida; a cotação (`GET /checkout/quote`) tem `quoteVersion` = hash do conteúdo cotado.
3. **Confirmar**: conexão simulada da carteira (`/connect`) → `POST /orders` com `quoteVersion` + `Idempotency-Key`.
4. `QUOTE_CHANGED` / `INSUFFICIENT_AVAILABILITY`: o servidor devolve a cotação atual; a UI mostra total anterior × novo e **pede reconfirmação** — nunca cobra um valor que o usuário não viu.
5. **Idempotência**: a chave é derivada da *tentativa* (`quoteVersion + dados do formulário`) e guardada em `sessionStorage`. Duplo clique, timeout ou queda de rede reenviam a **mesma** chave → o servidor devolve o mesmo pedido (até 2 reenvios automáticos em timeout/rede). Conteúdo diferente → chave nova.
6. Pedido criado → `/orders/:id` (URL própria, sobrevive a refresh). Status `pending → confirmed | rejected` chega por `order.updated`, com *polling* de 3 s como rede de segurança enquanto pendente. Confirmado: o servidor remove os itens comprados do carrinho; recusado: devolve a disponibilidade e mantém o carrinho.
7. Refresh no meio da compra: `PendingOrderBanner` no checkout leva ao pedido em andamento em vez de permitir outro.

## 6. Cache e sincronização (TanStack Query)

| Dado | staleTime | Observação |
| --- | --- | --- |
| referência (categorias, redes…) | ∞ | estático |
| catálogo / detalhe / destaques | 30–60 s | `keepPreviousData` na paginação/filtros (sem tela em branco) |
| carrinho | 10 s | escrito pelas mutations |
| cotação do checkout | 0 | sempre revalida ao montar |
| pedido pendente | — | `refetchInterval` 3 s só enquanto `pending` |

- **Retry**: até 2× com backoff exponencial **só** para falhas transitórias (rede, timeout, 5xx). Nunca 4xx. Mutations não fazem retry automático (o pedido tem a própria estratégia idempotente).
- **Cancelamento**: toda `queryFn` repassa o `AbortSignal` ao Axios → mudar filtro cancela a requisição anterior; respostas fora de ordem nunca sobrescrevem o filtro atual (testado com o cenário `jitter`).
- **Otimista com rollback**: favoritos (`onMutate` → snapshot → `onError` restaura → `onSettled` revalida).
- Erros de mutation viram toast global, exceto `meta.silent` (formulários exibem no campo).

## 7. Reconciliação REST × Socket

- **A API REST é a fonte da verdade**; eventos são *dicas* de que algo mudou.
- `nft.updated` → patch direto em todas as caches de NFT (lista, destaque, detalhe, relacionados, favoritos) **somente se `event.version` > versão em cache**. Se o NFT está no carrinho: toast + invalidação do carrinho e da cotação (o servidor recalcula; a UI não faz conta).
- `order.updated` → atualiza o pedido em cache (se versão maior), toast, invalida carrinho e histórico.
- **Duplicados/antigos**: o `RealtimeClient` descarta `eventId` já visto e `version ≤ última vista` por recurso.
- **Reconexão**: eventos podem ter sido perdidos → `invalidateQueries({ refetchType: 'active' })` revalida tudo que está na tela.

## 8. Backend simulado

- `MockDatabase` (classe) mantém usuários, sessões, carrinhos, pedidos, favoritos e estoque em `localStorage` (`kurio.mock-db`) — o estado sobrevive a refresh, como um backend real. `?reset` ou o painel restauram as fixtures.
- Senhas com hash (WebCrypto SHA-256), sessões com TTL por usuário (`curta@kurio.test` expira em 60 s).
- Liquidação de pedidos agendada (2,5 s) e **retomada após reload**.
- A mesma mudança gera resposta REST e evento (`db.events`), então os dois caminhos nunca divergem.
- **Cenários** (`src/mocks/scenarios.ts`) ligados por `?scenario=a,b`, pelo painel 🧪 ou por `window.__kurio` nos testes — ver README.

## 9. Limitações conhecidas

- **Socket.IO só com transporte `websocket`** (o binding do MSW não simula long-polling).
- **Ordem de bootstrap**: o MSW precisa substituir o `WebSocket` antes de o engine.io capturar o construtor; por isso a app é montada após `worker.start()` e o `socket.io-client` é importado sob demanda. Em produção real, sem MSW, isso some.
- O `vite preview` / deploy servem o mesmo bundle com mocks: **o runtime do MSW (~187 KB gz) e as fixtures fazem parte do carregamento** e pesam na Performance mobile do Lighthouse (ver README). Num backend real esse chunk não existiria.
- Sessão em `localStorage` (sem servidor para cookie `httpOnly`).
- Avatar é salvo como data URL (até 1 MB) — sem upload real.
- Arrays na URL de busca usam a serialização JSON padrão do TanStack Router (`category=["music"]`).
- Funcionalidades fora do escopo (Criadores, Aprenda, Ofertas, login social, recuperação de senha, newsletter) mostram aviso em vez de link morto.

## 10. Decisões de UX e desvios do Figma

| Tema | Decisão |
| --- | --- |
| Reuso × fidelidade (C5) | escalas de raio/tipografia normalizadas em tokens (`@theme`); componentes reutilizáveis acima de 1 px de fidelidade |
| Formato numérico/data (D2) | `Intl` com o idioma do navegador (fallback pt-BR): `1,19 ETH`, `5 de dez. de 2026`. Testes fixam pt-BR/America/Sao_Paulo |
| Contraste | `success`/`danger` do Figma clareados para AA sobre fundo escuro |
| Ícones | `lucide-react` (o Figma usa Iconly); logos de redes sociais com traços do Feather (MIT) |
| Login/cadastro | dialog sobre a página atual (Figma: tela própria) — o usuário não perde o contexto |
| Confirmação de pedido | página com URL própria (Figma: modal sobre página vazia) — sobrevive a refresh e pode ser compartilhada |
| Pagamento | o formulário longo do Figma (endereço, ENS, código de indicação…) foi dividido: dados de carteira vivem em **Conta › Carteiras**; o checkout escolhe uma carteira cadastrada e o app da carteira |
| Abas do catálogo | visual de abas, semântica de filtro (botões `aria-pressed`) — o conteúdo é a mesma grade |
| Pontos do carrossel | área de toque 24 px com o ponto de 10 px do Figma no centro (WCAG 2.5.8) |
| Carrinho mobile | card por item (imagem · nome/edição/total · stepper e lixeira), como no frame mobile |
| "Atividade" | implementada como histórico de pedidos (`/account/orders`) |
| Inconsistências do Figma | 19 itens catalogados em `docs/03-telas-e-inconsistencias.md` (token IDs, somas que não fecham, rótulos trocados…) — resolvidos com dados coerentes vindos da API |
