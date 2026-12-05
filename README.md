# Kurio — Marketplace de NFTs

Front-end do desafio Jungle Gaming: catálogo com busca e filtros, detalhe, favoritos, carrinho com cupom, checkout com carteira simulada, confirmação em tempo real e área do colecionador — tudo com **backend simulado no navegador** (MSW + Socket.IO), sem nenhum serviço externo.

- **Demo:** https://kurio-nft-marketplace-mu.vercel.app (backend simulado no navegador; painel 🧪 no canto inferior direito)
- **Deploy contínuo:** projeto Vercel ligado a este repositório — todo push na `main` publica em produção.
- **Arquitetura e decisões:** [ARCHITECTURE.md](ARCHITECTURE.md)

## Stack

React 19 · TypeScript 7 (strict) · Vite 8 · TanStack Router (rotas tipadas, file-based) · TanStack Query 5 · Axios · Zod · react-hook-form · Tailwind CSS 4 · componentes no estilo shadcn/ui sobre Radix · Socket.IO client · MSW 2 + `@mswjs/socket.io-binding` · Playwright · Lighthouse.

## Rodando

Requisitos: Node 24+, pnpm 10+, Google Chrome (os testes usam o Chrome do sistema).

```bash
pnpm install
```

```bash
pnpm dev            # http://localhost:5173 — mocks ligados
```

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | servidor de desenvolvimento com mocks |
| `pnpm build` | typecheck + build de produção (com mocks, igual ao deploy) |
| `pnpm preview` | serve o build em `http://localhost:4173` |
| `pnpm typecheck` | `tsc -b` |
| `pnpm lint` | oxlint |
| `pnpm test:e2e` | Playwright (sobe build + preview sozinho), desktop + mobile 390 px |
| `pnpm test:e2e:update` | regenera as baselines visuais |
| `pnpm lhci` | Lighthouse (início e detalhe · mobile e desktop · 3 execuções → mediana) em `lighthouse/` |

### Variáveis de ambiente (`.env`)

| Variável | Padrão | Uso |
| --- | --- | --- |
| `VITE_ENABLE_MOCKS` | `true` | liga o MSW (REST + Socket.IO simulados) |
| `VITE_API_BASE_URL` | `/api` | base das chamadas REST |
| `VITE_SOCKET_URL` | `wss://realtime.kurio.test` | endereço do Socket.IO (interceptado pelo MSW) |

## Contas de teste

Senha de todas: **`Kurio#2026`**

| E-mail | Para que serve |
| --- | --- |
| `nova@kurio.test` | conta completa: 2 carteiras (Ethereum e Polygon), 2 favoritos, 1 pedido anterior |
| `theo@kurio.test` | segunda conta (troca de usuário, merge de carrinho, isolamento de dados) |
| `lia@kurio.test` | sem carteira — o checkout orienta a cadastrar uma |
| `curta@kurio.test` | sessão de **60 s** — para ver a expiração de sessão acontecer naturalmente |

Cupons: `KURIO10` (10%), `GENESIS` (0,05 ETH, subtotal mínimo 1 ETH), `BLACKFRIDAY25` (expirado — mostra o erro).

## Cenários (simular falhas)

O botão 🧪 (canto inferior direito) abre o painel de cenários. Também dá para ligar pela URL: `?scenario=slow,price-change` (vale para a aba inteira; `?scenario=none` desliga).

| Cenário | Efeito |
| --- | --- |
| `fast` | sem latência |
| `slow` | 2 s em toda resposta (skeletons) |
| `jitter` | latências variáveis: respostas do catálogo chegam fora de ordem |
| `offline` | toda requisição falha como erro de rede |
| `server-error` | catálogo e detalhe respondem 500 |
| `flaky` | 1ª chamada de cada rota responde 503 (retry automático) |
| `empty` | catálogo vazio |
| `session-expired` | a próxima chamada autenticada encontra a sessão expirada |
| `favorite-fail` | favoritar falha (rollback otimista) |
| `price-change` | 3 s após abrir o checkout, o 1º item sobe 0,10 ETH (evento em tempo real) |
| `sold-out` | 3 s após abrir o checkout, a edição do 1º item esgota |
| `order-timeout` | a criação do pedido responde depois do timeout (recuperação idempotente) |
| `payment-rejected` | o pagamento é recusado na liquidação |
| `wallet-refuse` | a carteira recusa a conexão |

Ações do painel: derrubar o socket (reconexão + reconciliação), reenviar o último evento (duplicata), subir o preço / esgotar o NFT aberto, expirar a sessão agora e **restaurar os dados iniciais**. `?reset` na URL também restaura.

### Roteiros rápidos

- **Mudança de preço no checkout:** entre como `nova`, adicione itens, abra o pagamento com `?scenario=price-change` → em 3 s aparece o aviso e o total muda.
- **Pedido com timeout:** `?scenario=order-timeout` → confirmar; o cliente desiste após 10 s, reenvia com a mesma `Idempotency-Key` e recebe o mesmo pedido (nenhuma cobrança duplicada).
- **Sessão expirando no meio do uso:** entre como `curta` e espere 1 min (ou use o painel) → o login abre por cima da tela, sem perder o que estava preenchido.
- **Tempo real fora do checkout:** abra um NFT e use "Subir preço do NFT aberto" no painel.

## Testes

`pnpm test:e2e` — 55 testes (Chrome; desktop 1440 px e mobile 390 px), estado isolado por teste (cada contexto começa das fixtures), locale `pt-BR` e fuso `America/Sao_Paulo` fixos. Relatório HTML em `playwright-report/`, traces em falhas.

| Arquivo | Cobre |
| --- | --- |
| `catalog.spec.ts` | busca, filtros e histórico (voltar/recarregar); respostas fora de ordem; retry; skeleton; erro + tentar novamente; vazio; detalhe direto; 404 |
| `auth.spec.ts` | rota protegida → login → volta; credenciais inválidas; cadastro com validação; sessão expirada com login por cima; logout e isolamento entre usuários |
| `cart.spec.ts` | carrinho de visitante, quantidades e totais do servidor, limite de disponibilidade, cupom inválido/válido, merge no login; favoritos (sucesso, rollback, visitante) |
| `checkout.spec.ts` | compra completa com confirmação em tempo real; sem carteira; pagamento recusado; duplo clique; timeout idempotente; carteira recusa; preço mudou (reconfirmação); preço/esgotamento por socket |
| `account.spec.ts` | perfil, avatar, troca de senha, cadastro de carteira com validação |
| `realtime.spec.ts` | eventos duplicados/antigos ignorados; reconciliação após queda do socket |
| `a11y.spec.ts` | skip link, login só com teclado, erros associados aos campos, foco em modal |
| `visual.spec.ts` | regressão visual de início, detalhe, carrinho e pagamento (desktop + mobile) |

## Lighthouse

Build de produção servido pelo `vite preview` (mocks ligados), mediana de 3 execuções. Relatórios completos em [`lighthouse/`](lighthouse/summary.md).

<!-- LIGHTHOUSE:START -->
Lighthouse 13.7.0 · Node v24.18.0 · 2026-12-05T20:57:00.691Z

| Página | Perfil | Perf (3 execuções) | Perf (mediana) | A11y | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|---|
| inicio | mobile | 62 / 71 / 67 | **67** | 100 | 100 | 100 | 3.7 s | 0 | 1,080 ms |
| inicio | desktop | 100 / 100 / 99 | **100** | 100 | 100 | 100 | 0.8 s | 0 | 50 ms |
| detalhe | mobile | 72 / 72 / 72 | **72** | 100 | 100 | 100 | 3.4 s | 0 | 830 ms |
| detalhe | desktop | 97 / 92 / 97 | **97** | 100 | 100 | 100 | 1.0 s | 0.088 | 50 ms |
<!-- LIGHTHOUSE:END -->

Acessibilidade, Best Practices e SEO em 100 em todas as combinações; desktop ≥ 97. A Performance **mobile** fica abaixo da meta de 90 por causa do runtime de mocks: o chunk do MSW (~187 KB gzip, incluindo `tough-cookie`/`tldts`) precisa ser baixado e executado **antes** da primeira renderização (requisito para interceptar REST e WebSocket), sob a CPU 4× mais lenta da simulação mobile. Já aplicado: code-splitting por rota, `socket.io-client` sob demanda, formulário de login do modal de sessão sob demanda, `modulepreload` dos chunks de bootstrap, imagens WebP responsivas com `fetchpriority` no hero. Com uma API real (sem MSW no bundle) esse custo desaparece.

## Estrutura

```
src/
  main.tsx            bootstrap (MSW → app)
  app/                QueryClient, router, montagem
  routes/             rotas (finas): validação de URL, guard, prefetch
  features/           catalog · auth · cart · favorites · checkout · account
  shared/
    api/              Axios, ApiError, sessão, chaves de cache
    contracts/        schemas Zod (tipos + validação) — usados também pelos mocks
    domain/           EthAmount (dinheiro em BigInt)
    realtime/         RealtimeClient + sincronização com o cache
    ui/ components/   primitivos (Radix) e componentes do produto
  mocks/              MockDatabase, handlers REST, servidor Socket.IO, cenários, fixtures
tests/e2e/            Playwright
scripts/lighthouse.mjs
```
