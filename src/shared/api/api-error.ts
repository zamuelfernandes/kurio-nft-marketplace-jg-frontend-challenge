import { isAxiosError, isCancel } from 'axios'
import { ApiErrorBody, type ErrorCode } from '@/shared/contracts'

type Kind = 'http' | 'network' | 'timeout' | 'cancelled' | 'invalid-response'

/**
 * Erro único da camada de rede (≈ Failure do Result<T> no Flutter).
 * O interceptor do Axios converte QUALQUER falha nisto, então a UI só conhece ApiError.
 */
export class ApiError extends Error {
  readonly kind: Kind
  readonly status: number | null
  readonly code: ErrorCode | null
  readonly fieldErrors: Record<string, string>
  readonly details: Record<string, unknown>

  constructor(opts: { kind: Kind; message: string; status?: number | null; code?: ErrorCode | null; fieldErrors?: Record<string, string>; details?: Record<string, unknown> }) {
    super(opts.message)
    this.name = 'ApiError'
    this.kind = opts.kind
    this.status = opts.status ?? null
    this.code = opts.code ?? null
    this.fieldErrors = opts.fieldErrors ?? {}
    this.details = opts.details ?? {}
  }

  /** Falhas que valem nova tentativa automática: rede, timeout e 5xx. Nunca 4xx. */
  get isTransient(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || (this.status !== null && this.status >= 500)
  }

  get isAuthError(): boolean {
    return this.code === 'UNAUTHENTICATED' || this.code === 'SESSION_EXPIRED'
  }

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) return error
    if (isCancel(error)) return new ApiError({ kind: 'cancelled', message: 'Requisição cancelada.' })
    if (isAxiosError(error)) {
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return new ApiError({ kind: 'timeout', message: 'A requisição demorou demais. Tente novamente.' })
      if (!error.response) return new ApiError({ kind: 'network', message: 'Sem conexão com o servidor. Verifique sua rede e tente novamente.' })
      const parsed = ApiErrorBody.safeParse(error.response.data)
      if (parsed.success) {
        const { code, message, details } = parsed.data.error
        const { fields, ...rest } = details ?? {}
        return new ApiError({ kind: 'http', status: error.response.status, code, message, fieldErrors: fields ?? {}, details: rest })
      }
      return new ApiError({ kind: 'http', status: error.response.status, message: `Erro inesperado (${error.response.status}).` })
    }
    return new ApiError({ kind: 'invalid-response', message: error instanceof Error ? error.message : 'Erro desconhecido.' })
  }
}
