import { EthAmount } from '@/shared/domain/eth-amount'

/** Idioma do navegador (decisão D2), com fallback pt-BR. Testes fixam pt-BR para estabilidade. */
export const locale = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'pt-BR'
const decimalSeparator = new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === 'decimal')?.value ?? ','

/**
 * Formata ETH SEM converter para número (preserva a precisão exata da string decimal),
 * trocando apenas o separador decimal conforme o idioma.
 */
export function formatEth(value: string, opts: { suffix?: boolean } = {}): string {
  const text = EthAmount.parse(value).toString()
  return `${text.replace('.', decimalSeparator)}${opts.suffix === false ? '' : ' ETH'}`
}

export const formatDate = (iso: string, style: 'medium' | 'long' = 'medium') =>
  new Intl.DateTimeFormat(locale, { dateStyle: style }).format(new Date(iso))

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

/** 0xA91F3c…E82C */
export const shortHash = (hash: string, head = 6, tail = 4) => (hash.length > head + tail + 1 ? `${hash.slice(0, head)}…${hash.slice(-tail)}` : hash)
