import axios, { type AxiosRequestConfig } from 'axios'
import type { z } from 'zod'
import { ApiError } from './api-error'
import { sessionStore } from './session-store'

/**
 * Instância ÚNICA do Axios (≈ ApiClient/Service do Flutter). Todo REST passa por aqui (I3).
 * - injeta Authorization e X-Cart-Id;
 * - converte qualquer falha em ApiError;
 * - sessão expirada → limpa a sessão com motivo 'expired' (a UI reage abrindo o login e preservando a rota).
 */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use((config) => {
  const token = sessionStore.token
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  config.headers.set('X-Cart-Id', sessionStore.guestCartId)
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = ApiError.from(error)
    if (apiError.code === 'SESSION_EXPIRED' || (apiError.code === 'UNAUTHENTICATED' && sessionStore.current)) {
      sessionStore.clear('expired')
    }
    return Promise.reject(apiError)
  },
)

/** GET/POST/... com validação da resposta pelo schema do contrato (I4). */
export async function request<S extends z.ZodTypeAny>(schema: S, config: AxiosRequestConfig): Promise<z.infer<S>> {
  const { data } = await http.request(config)
  const parsed = schema.safeParse(data)
  if (!parsed.success) {
    console.error('Resposta fora do contrato', config.url, parsed.error.issues)
    throw new ApiError({ kind: 'invalid-response', message: 'A resposta do servidor está fora do contrato esperado.' })
  }
  return parsed.data
}

/** Para respostas sem corpo (204). */
export async function send(config: AxiosRequestConfig): Promise<void> {
  await http.request(config)
}
