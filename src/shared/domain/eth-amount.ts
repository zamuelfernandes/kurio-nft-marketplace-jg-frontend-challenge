/**
 * Valor em ETH com precisão exata (18 casas, como o wei) sobre BigInt.
 * Nunca usa float: "0.1 + 0.2" aqui é exatamente "0.3".
 *
 * Imutável (value object): toda operação devolve uma nova instância.
 * Usado pela UI (exibição/validação) e pelos mocks (cálculo de cotação), garantindo a mesma aritmética dos dois lados.
 */
const DECIMALS = 18
const SCALE = 10n ** BigInt(DECIMALS)
const PATTERN = /^-?\d+(\.\d+)?$/

export class EthAmount {
  static readonly ZERO = new EthAmount(0n)

  /** Valor em unidades mínimas (10^-18 ETH). */
  readonly units: bigint

  private constructor(units: bigint) {
    this.units = units
  }

  /** Aceita strings decimais como "1.19" ou "26.846". Lança erro para entradas inválidas. */
  static parse(value: string): EthAmount {
    const text = value.trim()
    if (!PATTERN.test(text)) throw new Error(`Valor ETH inválido: "${value}"`)
    const negative = text.startsWith('-')
    const [int = '0', frac = ''] = text.replace('-', '').split('.')
    if (frac.length > DECIMALS) throw new Error(`Mais de ${DECIMALS} casas decimais: "${value}"`)
    const units = BigInt(int) * SCALE + BigInt(frac.padEnd(DECIMALS, '0'))
    return new EthAmount(negative ? -units : units)
  }

  static isValid(value: string): boolean {
    return PATTERN.test(value.trim())
  }

  static sum(values: Iterable<EthAmount>): EthAmount {
    let total = 0n
    for (const v of values) total += v.units
    return new EthAmount(total)
  }

  plus(other: EthAmount): EthAmount {
    return new EthAmount(this.units + other.units)
  }

  minus(other: EthAmount): EthAmount {
    return new EthAmount(this.units - other.units)
  }

  /** Multiplica por inteiro (quantidade). */
  times(quantity: number): EthAmount {
    if (!Number.isInteger(quantity)) throw new Error('Quantidade deve ser inteira')
    return new EthAmount(this.units * BigInt(quantity))
  }

  /** Percentual exato, truncado na 18ª casa. Ex.: percent("10") = 10 %. */
  percent(rate: string): EthAmount {
    return new EthAmount((this.units * EthAmount.parse(rate).units) / (100n * SCALE))
  }

  min(other: EthAmount): EthAmount {
    return this.units <= other.units ? this : other
  }

  compare(other: EthAmount): -1 | 0 | 1 {
    return this.units === other.units ? 0 : this.units < other.units ? -1 : 1
  }

  equals(other: EthAmount): boolean {
    return this.units === other.units
  }

  isZero(): boolean {
    return this.units === 0n
  }

  /** Representação canônica de transporte (string decimal, sem zeros à direita, mínimo 2 casas). */
  toString(minDecimals = 2): string {
    const negative = this.units < 0n
    const abs = negative ? -this.units : this.units
    let frac = (abs % SCALE).toString().padStart(DECIMALS, '0').replace(/0+$/, '')
    if (frac.length < minDecimals) frac = frac.padEnd(minDecimals, '0')
    return `${negative ? '-' : ''}${abs / SCALE}${frac ? `.${frac}` : ''}`
  }

  toJSON(): string {
    return this.toString()
  }
}
