import { useNavigate } from '@tanstack/react-router'
import { z } from 'zod'

/**
 * Login/cadastro é um DIALOG por cima da página atual, controlado pela URL (search params da rota raiz):
 *   ?auth=login|register  → abre o dialog no modo indicado
 *   &redirect=/checkout   → para onde ir depois de entrar (sem redirect: só fecha e fica na página)
 * Vantagens: "Voltar" do navegador fecha o dialog, o link é compartilhável e funciona em qualquer rota.
 */
export const AuthSearch = z.object({
  auth: z.enum(['login', 'register']).optional().catch(undefined),
  redirect: z.string().optional().catch(undefined),
})
export type AuthMode = 'login' | 'register'

/** Abre o dialog de autenticação sobre a página atual. */
export function useOpenAuth() {
  const navigate = useNavigate()
  return (mode: AuthMode = 'login', redirect?: string) =>
    void navigate({ to: '.', search: ((prev: Record<string, unknown>) => ({ ...prev, auth: mode, redirect })) as never })
}
