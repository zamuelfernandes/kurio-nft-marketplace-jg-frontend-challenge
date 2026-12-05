/**
 * Cenários determinísticos e reproduzíveis (M4/M6).
 * Ativação: ?scenario=slow,price-change na URL (persistem na aba via sessionStorage) · ?scenario=none limpa.
 * Também pelo painel de desenvolvimento (window.__kurio) e pelos testes Playwright.
 */
export const SCENARIOS = {
  fast: 'Sem latência (testes rápidos).',
  slow: 'Latência alta e fixa (2 s) em todas as respostas — evidencia skeletons.',
  jitter: 'Latência variável e determinística: respostas do catálogo chegam fora de ordem.',
  offline: 'Toda requisição falha como erro de rede.',
  'server-error': 'Catálogo e detalhe respondem 500.',
  flaky: 'A 1ª chamada de cada rota responde 503; as seguintes funcionam (testa retry).',
  empty: 'Catálogo sem resultados.',
  'session-expired': 'A próxima requisição autenticada encontra a sessão expirada.',
  'favorite-fail': 'Favoritar/desfavoritar responde 503 (testa rollback otimista).',
  'price-change': '3 s após carregar o checkout, o 1º item do carrinho sobe 0.10 ETH (evento nft.updated).',
  'sold-out': '3 s após carregar o checkout, a edição do 1º item esgota (evento nft.updated).',
  'order-timeout': 'A 1ª criação de pedido responde depois do timeout do cliente (recuperação por idempotência).',
  'payment-rejected': 'O pagamento é recusado na liquidação (order.updated → rejected).',
  'wallet-refuse': 'A carteira recusa a conexão.',
} as const
export type ScenarioName = keyof typeof SCENARIOS

const STORAGE_KEY = 'kurio.scenarios'
const JITTER = [1600, 150, 900, 300, 1200, 100, 700, 450]

export class ScenarioController {
  private active = new Set<ScenarioName>()
  private consumed = new Set<string>()
  private jitterIndex = 0

  constructor() {
    const fromUrl = new URLSearchParams(location.search).get('scenario')
    if (fromUrl !== null) {
      this.set(fromUrl === 'none' ? [] : (fromUrl.split(',').filter((s) => s in SCENARIOS) as ScenarioName[]))
    } else {
      const stored = sessionStorage.getItem(STORAGE_KEY)
      if (stored) this.active = new Set(JSON.parse(stored) as ScenarioName[])
    }
  }

  set(names: ScenarioName[]) {
    this.active = new Set(names)
    this.consumed.clear()
    this.jitterIndex = 0
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(names))
  }

  list(): ScenarioName[] {
    return [...this.active]
  }

  is(name: ScenarioName): boolean {
    return this.active.has(name)
  }

  /** true apenas na primeira vez que for consultado com essa chave (efeitos "uma vez só"). */
  once(name: ScenarioName, key = ''): boolean {
    const id = `${name}:${key}`
    if (!this.is(name) || this.consumed.has(id)) return false
    this.consumed.add(id)
    return true
  }

  latency(route: string): number {
    if (this.is('fast')) return 0
    if (this.is('slow')) return 2000
    if (this.is('jitter') && route.startsWith('GET /api/nfts')) return JITTER[this.jitterIndex++ % JITTER.length]!
    return 200
  }
}
